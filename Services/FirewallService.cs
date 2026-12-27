using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Threading.Tasks;

namespace WinPurifyPro.Services
{
    /// <summary>
    /// Windows 방화벽 예외 규칙(Inbound / Outbound) 자동 등록 및 해제 서비스
    /// - 버전 정보가 포함된 규칙명 (예: "WinPurify Pro v4.23.3", "WinPurify Central Commander v4.23.3")
    /// - 범용 클라이언트 규칙명 (예: "WinPurify Pro Main Client", "WinPurify Central Commander")
    /// - 인스톨러 및 애플리케이션 런타임 양방향 완벽 지원
    /// </summary>
    public static class FirewallService
    {
        public static string AppVersion => AppEnvironment.AppVersion;

        /// <summary>
        /// 현재 실행 중인 메인 애플리케이션에 대해 버전 정보가 포함된 방화벽 규칙을 백그라운드에서 자동 등록합니다.
        /// </summary>
        public static void EnsureAppFirewallRulesAsync()
        {
            if (!MultiEngineDispatcher.IsProcessElevated()) return;
            Task.Run(() =>
            {
                try
                {
                    string exePath = Process.GetCurrentProcess().MainModule?.FileName 
                                     ?? Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "WinPurifyPro.exe");
                    string version = AppVersion;

                    RegisterRule($"WinPurify Pro v{version}", "in", exePath, $"WinPurify Pro v{version} 메인 클라이언트 인바운드 방화벽 허용 규칙");
                    RegisterRule($"WinPurify Pro v{version} (Outbound)", "out", exePath, $"WinPurify Pro v{version} 메인 클라이언트 아웃바운드 방화벽 허용 규칙");
                    RegisterRule("WinPurify Pro Main Client", "in", exePath, "WinPurify Pro 메인 클라이언트 범용 인바운드 방화벽 허용 규칙");
                    RegisterRule("WinPurify Pro Main Client Outbound", "out", exePath, "WinPurify Pro 메인 클라이언트 범용 아웃바운드 방화벽 허용 규칙");
                }
                catch
                {
                    // 비관리자 권한 또는 방화벽 서비스 비활성화 시 예외 무시
                }
            });
        }

        /// <summary>
        /// Central Commander 실행 파일에 대해 버전 정보가 포함된 방화벽 규칙을 등록합니다.
        /// </summary>
        public static void EnsureCommanderFirewallRulesAsync()
        {
            if (!MultiEngineDispatcher.IsProcessElevated()) return;
            Task.Run(() =>
            {
                try
                {
                    string exePath = Process.GetCurrentProcess().MainModule?.FileName 
                                     ?? Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "WinPurifyPro.exe");
                    string version = AppVersion;

                    RegisterRule($"WinPurify Central Commander v{version}", "in", exePath, $"WinPurify Central Commander v{version} 원격 관제 콘솔 인바운드 방화벽 허용 규칙");
                    RegisterRule($"WinPurify Central Commander v{version} (Outbound)", "out", exePath, $"WinPurify Central Commander v{version} 원격 관제 콘솔 아웃바운드 방화벽 허용 규칙");
                    RegisterRule("WinPurify Central Commander", "in", exePath, "WinPurify Central Commander 원격 관제 콘솔 범용 인바운드 방화벽 허용 규칙");
                    RegisterRule("WinPurify Central Commander Outbound", "out", exePath, "WinPurify Central Commander 원격 관제 콘솔 범용 아웃바운드 방화벽 허용 규칙");
                }
                catch
                {
                    // 비관리자 권한 또는 방화벽 서비스 비활성화 시 예외 무시
                }
            });
        }

        /// <summary>
        /// 원격 관제 통신을 위한 암호화 포트(TCP 9874 TLS 1.3 및 UDP 9871 Discovery) 방화벽 인바운드/아웃바운드 규칙을 등록합니다.
        /// (평문 TCP 9870 규칙이 존재할 경우 보안 단일화를 위해 자동 제거합니다)
        /// </summary>
        public static void EnsureRemotePortsFirewallRulesAsync(int udpPort = 9871, int tlsPort = 9874)
        {
            if (!MultiEngineDispatcher.IsProcessElevated()) return;
            Task.Run(() =>
            {
                try
                {
                    // 0. 레거시 평문 HTTP 9870 방화벽 규칙 정리
                    RunNetsh("advfirewall firewall delete rule name=\"WinPurify Remote Port TCP 9870\"");
                    RunNetsh("advfirewall firewall delete rule name=\"WinPurify Remote Port TCP 9870 Outbound\"");

                    // 1. TCP TLS 1.3 암호화 HTTPS 엔드포인트 규칙
                    RegisterPortRule("WinPurify Remote TLS TCP " + tlsPort, "in", "TCP", tlsPort, $"WinPurify Pro 암호화 TLS 1.3 원격 관제 포트(TCP {tlsPort})");
                    RegisterPortRule("WinPurify Remote TLS TCP " + tlsPort + " Outbound", "out", "TCP", tlsPort, $"WinPurify Pro 암호화 TLS 1.3 원격 관제 응답 포트(TCP {tlsPort} Outbound)");

                    // 2. UDP Discovery 브로드캐스트 규칙
                    RegisterPortRule("WinPurify Remote Discovery UDP " + udpPort, "in", "UDP", udpPort, $"WinPurify Pro 원격 자동 탐색 브로드캐스트 포트(UDP {udpPort})");
                    RegisterPortRule("WinPurify Remote Discovery UDP " + udpPort + " Outbound", "out", "UDP", udpPort, $"WinPurify Pro 원격 자동 탐색 브로드캐스트 송신 포트(UDP {udpPort} Outbound)");
                }
                catch
                {
                    // 비관리자 권한 또는 방화벽 서비스 비활성화 시 예외 무시
                }
            });
        }

        /// <summary>
        /// 원격 관제 통신 전용 포트 방화벽 규칙을 삭제합니다.
        /// </summary>
        public static Task RemoveRemotePortsFirewallRulesAsync(int udpPort = 9871, int tlsPort = 9874)
        {
            if (!MultiEngineDispatcher.IsProcessElevated()) return Task.CompletedTask;
            return Task.Run(() =>
            {
                try
                {
                    RunNetsh("advfirewall firewall delete rule name=\"WinPurify Remote Port TCP 9870\"");
                    RunNetsh("advfirewall firewall delete rule name=\"WinPurify Remote Port TCP 9870 Outbound\"");
                    RunNetsh($"advfirewall firewall delete rule name=\"WinPurify Remote TLS TCP {tlsPort}\"");
                    RunNetsh($"advfirewall firewall delete rule name=\"WinPurify Remote TLS TCP {tlsPort} Outbound\"");
                    RunNetsh($"advfirewall firewall delete rule name=\"WinPurify Remote Discovery UDP {udpPort}\"");
                    RunNetsh($"advfirewall firewall delete rule name=\"WinPurify Remote Discovery UDP {udpPort} Outbound\"");
                }
                catch { }
            });
        }

        private static void RegisterPortRule(string ruleName, string direction, string protocol, int port, string description)
        {
            try
            {
                RunNetsh($"advfirewall firewall delete rule name=\"{ruleName}\"");
                string args = $"advfirewall firewall add rule name=\"{ruleName}\" dir={direction} action=allow protocol={protocol} localport={port} enable=yes profile=any description=\"{description}\"";
                RunNetsh(args);
            }
            catch { }
        }

        private static void RegisterRule(string ruleName, string direction, string programPath, string description)
        {
            try
            {
                // 기존 동일 규칙명이 있을 경우 중복 방지를 위해 삭제 후 재생성
                RunNetsh($"advfirewall firewall delete rule name=\"{ruleName}\"");

                // 인바운드 / 아웃바운드 규칙 등록
                string args = $"advfirewall firewall add rule name=\"{ruleName}\" dir={direction} action=allow program=\"{programPath}\" enable=yes profile=any description=\"{description}\"";
                RunNetsh(args);
            }
            catch { }
        }

        private static void RunNetsh(string arguments)
        {
            var psi = new ProcessStartInfo
            {
                FileName = "netsh.exe",
                Arguments = arguments,
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden
            };

            using var proc = Process.Start(psi);
            if (proc != null && !proc.WaitForExit(3000))
            {
                try { proc.Kill(); } catch { }
            }
        }
    }
}
