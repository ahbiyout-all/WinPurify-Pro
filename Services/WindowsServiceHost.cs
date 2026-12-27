using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;

namespace WinPurifyPro.Services
{
    /// <summary>
    /// Windows SCM(Service Control Manager)과 통신하는 네이티브 윈도우 서비스 호스트
    /// 인스톨러로 데스크탑에 설치 시 시스템 서비스로 상시 구동되어 원격 커맨더 명령을 수신합니다.
    /// </summary>
    public static class WindowsServiceHost
    {
        #region Win32 SCM Native Interop

        [StructLayout(LayoutKind.Sequential)]
        private struct SERVICE_TABLE_ENTRY
        {
            public IntPtr lpServiceName;
            public ServiceMainDelegate lpServiceProc;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct SERVICE_STATUS
        {
            public int dwServiceType;
            public int dwCurrentState;
            public int dwControlsAccepted;
            public int dwWin32ExitCode;
            public int dwServiceSpecificExitCode;
            public int dwCheckPoint;
            public int dwWaitHint;
        }

        private const int SERVICE_WIN32_OWN_PROCESS = 0x00000010;
        private const int SERVICE_STOPPED = 0x00000001;
        private const int SERVICE_START_PENDING = 0x00000002;
        private const int SERVICE_STOP_PENDING = 0x00000003;
        private const int SERVICE_RUNNING = 0x00000004;

        private const int SERVICE_ACCEPT_STOP = 0x00000001;
        private const int SERVICE_ACCEPT_SHUTDOWN = 0x00000004;

        private const int SERVICE_CONTROL_STOP = 0x00000001;
        private const int SERVICE_CONTROL_SHUTDOWN = 0x00000005;

        private delegate void ServiceMainDelegate(int argc, IntPtr argv);
        private delegate int ServiceControlHandlerExDelegate(int control, int eventType, IntPtr eventData, IntPtr context);

        [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        private static extern bool StartServiceCtrlDispatcher([In] SERVICE_TABLE_ENTRY[] lpServiceTable);

        [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        private static extern IntPtr RegisterServiceCtrlHandlerEx(
            string lpServiceName,
            ServiceControlHandlerExDelegate lpHandlerProc,
            IntPtr lpContext);

        [DllImport("advapi32.dll", SetLastError = true)]
        private static extern bool SetServiceStatus(IntPtr hServiceStatus, ref SERVICE_STATUS lpServiceStatus);

        #endregion

        private static readonly object _statusLock = new object();
        private static IntPtr _statusHandle = IntPtr.Zero;
        private static SERVICE_STATUS _serviceStatus;
        private static ManualResetEventSlim? _stopEvent;
        private static ServiceMainDelegate? _serviceMainDelegate;
        private static ServiceControlHandlerExDelegate? _controlHandlerDelegate;

        /// <summary>
        /// Windows Service로서 서비스 루프 진입
        /// </summary>
        public static void RunAsService()
        {
            _stopEvent = new ManualResetEventSlim(false);
            _serviceMainDelegate = ServiceMain;

            var serviceTable = new SERVICE_TABLE_ENTRY[2];
            serviceTable[0].lpServiceName = Marshal.StringToHGlobalUni(AppEnvironment.ServiceName);
            serviceTable[0].lpServiceProc = _serviceMainDelegate;
            serviceTable[1].lpServiceName = IntPtr.Zero;
            serviceTable[1].lpServiceProc = null!;

            bool dispatcherStarted = false;
            try
            {
                // SCM에 서비스 디스패처 등록
                dispatcherStarted = StartServiceCtrlDispatcher(serviceTable);
            }
            catch
            {
                dispatcherStarted = false;
            }
            finally
            {
                if (serviceTable[0].lpServiceName != IntPtr.Zero)
                {
                    Marshal.FreeHGlobal(serviceTable[0].lpServiceName);
                }
            }

            // SCM 디스패처가 실패한 경우 (예: 관리자 콘솔에서 직접 --service 실행한 경우)
            if (!dispatcherStarted)
            {
                RunAsInteractiveDaemon();
            }
        }

        private static void ServiceMain(int argc, IntPtr argv)
        {
            try
            {
                // Windows Service는 기본 작업 디렉토리가 C:\Windows\System32이므로 앱 설치 디렉토리로 전환
                Directory.SetCurrentDirectory(AppDomain.CurrentDomain.BaseDirectory);
            }
            catch { }

            _controlHandlerDelegate = ServiceControlHandler;
            _statusHandle = RegisterServiceCtrlHandlerEx(AppEnvironment.ServiceName, _controlHandlerDelegate, IntPtr.Zero);

            if (_statusHandle == IntPtr.Zero)
            {
                return;
            }

            // 1. SERVICE_START_PENDING 보고
            UpdateStatus(SERVICE_START_PENDING, 5000);

            try
            {
                // 2. RemoteAgentService 에이전트 시작 (TLS 9874 / UDP 9871)
                RemoteAgentService.Instance.StartAgent(
                    RemoteAgentService.DefaultTlsPort,
                    RemoteAgentService.DefaultDiscoveryPort);

                // 3. SERVICE_RUNNING 보고
                UpdateStatus(SERVICE_RUNNING, 0, SERVICE_ACCEPT_STOP | SERVICE_ACCEPT_SHUTDOWN);
            }
            catch (Exception ex)
            {
                LogServiceError("에이전트 서비스 시작 실패: " + ex.Message);
                UpdateStatus(SERVICE_STOPPED, 0, 0, 1064); // ERROR_EXCEPTION_IN_SERVICE
                return;
            }

            // 4. 서비스 중지 신호 대기
            _stopEvent?.Wait();

            // 5. 종료 처리
            UpdateStatus(SERVICE_STOP_PENDING, 3000);
            try
            {
                RemoteAgentService.Instance.StopAgent();
            }
            catch { }

            UpdateStatus(SERVICE_STOPPED, 0);
        }

        private static int ServiceControlHandler(int control, int eventType, IntPtr eventData, IntPtr context)
        {
            switch (control)
            {
                case SERVICE_CONTROL_STOP:
                case SERVICE_CONTROL_SHUTDOWN:
                    UpdateStatus(SERVICE_STOP_PENDING, 3000);
                    _stopEvent?.Set();
                    return 0; // NO_ERROR
                default:
                    return 0;
            }
        }

        private static void UpdateStatus(int currentState, int waitHint, int controlsAccepted = 0, int win32ExitCode = 0)
        {
            lock (_statusLock)
            {
                if (_statusHandle == IntPtr.Zero) return;

                _serviceStatus.dwServiceType = SERVICE_WIN32_OWN_PROCESS;
                _serviceStatus.dwCurrentState = currentState;
                _serviceStatus.dwControlsAccepted = controlsAccepted;
                _serviceStatus.dwWin32ExitCode = win32ExitCode;
                _serviceStatus.dwServiceSpecificExitCode = 0;
                _serviceStatus.dwCheckPoint = 0;
                _serviceStatus.dwWaitHint = waitHint;

                SetServiceStatus(_statusHandle, ref _serviceStatus);
            }
        }

        /// <summary>
        /// SCM 없이 대화형 데몬 모드로 실행할 때의 폴백 루프
        /// </summary>
        private static void RunAsInteractiveDaemon()
        {
            using var cts = new CancellationTokenSource();
            Console.CancelKeyPress += (s, e) =>
            {
                e.Cancel = true;
                cts.Cancel();
            };

            try
            {
                RemoteAgentService.Instance.StartAgent();
                // 종료 시까지 대기
                while (!cts.IsCancellationRequested)
                {
                    Thread.Sleep(1000);
                }
            }
            catch (Exception ex)
            {
                LogServiceError("대화형 데몬 실행 오류: " + ex.Message);
            }
            finally
            {
                RemoteAgentService.Instance.StopAgent();
            }
        }

        private static void LogServiceError(string message)
        {
            try
            {
                string logDir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logs");
                Directory.CreateDirectory(logDir);
                string logFile = Path.Combine(logDir, "agent_service.log");
                File.AppendAllText(logFile, $"[{DateTime.Now:yyyy-MM-dd HH:mm:ss}] {message}{Environment.NewLine}");
            }
            catch { }
        }

        /// <summary>
        /// 서비스 등록 여부 확인
        /// </summary>
        public static bool IsServiceInstalled()
        {
            try
            {
                using var key = Microsoft.Win32.Registry.LocalMachine.OpenSubKey($@"SYSTEM\CurrentControlSet\Services\{AppEnvironment.ServiceName}");
                return key != null;
            }
            catch
            {
                return false;
            }
        }

        /// <summary>
        /// 백그라운드 비동기로 서비스 등록 및 상태 점검 (미등록 시 자동 등록 시도)
        /// </summary>
        public static Task EnsureServiceRegisteredAsync()
        {
            return Task.Run(() =>
            {
                try
                {
                    if (!AppEnvironment.IsInstalled) return;

                    if (!IsServiceInstalled())
                    {
                        string currentExe = Process.GetCurrentProcess().MainModule?.FileName 
                                            ?? Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "WinPurifyPro.exe");
                        if (File.Exists(currentExe))
                        {
                            InstallService(currentExe);
                        }
                    }
                }
                catch { }
            });
        }

        private static string GetScExecutablePath()
        {
            string sysSc = Path.Combine(Environment.SystemDirectory, "sc.exe");
            return File.Exists(sysSc) ? sysSc : "sc.exe";
        }

        private static bool RunScCommand(string scExe, string arguments, int timeoutMs, out int exitCode, string? label = null)
        {
            exitCode = -1;
            try
            {
                var psi = new ProcessStartInfo(scExe, arguments)
                {
                    UseShellExecute = false,
                    CreateNoWindow = true
                };
                using var proc = Process.Start(psi);
                if (proc == null)
                {
                    LogServiceError($"sc.exe {label ?? arguments} 프로세스 시작 실패");
                    return false;
                }
                if (!proc.WaitForExit(timeoutMs))
                {
                    try { proc.Kill(); } catch { }
                    LogServiceError($"sc.exe {label ?? arguments} 시간 초과({timeoutMs}ms)");
                    return false;
                }
                exitCode = proc.ExitCode;
                return exitCode == 0;
            }
            catch (Exception ex)
            {
                LogServiceError($"sc.exe {label ?? arguments} 실행 예외: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// sc.exe를 통한 윈도우 서비스 설치 및 시작
        /// </summary>
        public static bool InstallService(string? exePath = null)
        {
            try
            {
                exePath ??= Process.GetCurrentProcess().MainModule?.FileName 
                            ?? Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "WinPurifyPro.exe");

                if (!File.Exists(exePath))
                {
                    LogServiceError($"서비스 설치 실패: 실행 파일 없음 ({exePath})");
                    return false;
                }

                string scExe = GetScExecutablePath();

                // 기존 잔여 서비스 삭제
                UninstallService();
                Thread.Sleep(300);

                string binPath = $"\\\"{exePath}\\\" --service";
                string createArgs = $"create {AppEnvironment.ServiceName} binPath= \"{binPath}\" start= auto DisplayName= \"{AppEnvironment.ServiceDisplayName}\"";
                if (!RunScCommand(scExe, createArgs, 5000, out int createCode, "create"))
                {
                    LogServiceError($"서비스 create 실패 (ExitCode={createCode}, 관리자 권한 필요)");
                    return false;
                }

                // 설명 설정 (실패해도 서비스 본체는 유효하므로 경고만 기록)
                string descArgs = $"description {AppEnvironment.ServiceName} \"{AppEnvironment.ServiceDescription}\"";
                if (!RunScCommand(scExe, descArgs, 3000, out int descCode, "description"))
                {
                    LogServiceError($"서비스 description 설정 실패 (ExitCode={descCode})");
                }

                // 서비스 시작 (1056 = 이미 실행 중)
                if (!RunScCommand(scExe, $"start {AppEnvironment.ServiceName}", 8000, out int startCode, "start") && startCode != 1056)
                {
                    LogServiceError($"서비스 start 실패 (ExitCode={startCode})");
                    return false;
                }

                return true;
            }
            catch (Exception ex)
            {
                LogServiceError($"서비스 설치 예외: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// sc.exe를 통한 윈도우 서비스 삭제
        /// </summary>
        public static bool UninstallService()
        {
            try
            {
                string scExe = GetScExecutablePath();
                // stop 실패(1060=미설치, 1062=이미 중지)는 삭제 시도 계속 진행
                RunScCommand(scExe, $"stop {AppEnvironment.ServiceName}", 5000, out _, "stop");

                // delete 성공(0) 또는 미존재(1060)만 성공으로 간주
                bool deleted = RunScCommand(scExe, $"delete {AppEnvironment.ServiceName}", 5000, out int delCode, "delete");
                if (!deleted && delCode != 1060)
                {
                    LogServiceError($"서비스 delete 실패 (ExitCode={delCode}, 관리자 권한 필요)");
                    return false;
                }

                return true;
            }
            catch (Exception ex)
            {
                LogServiceError($"서비스 제거 예외: {ex.Message}");
                return false;
            }
        }
    }
}
