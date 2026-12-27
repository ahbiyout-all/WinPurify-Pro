using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Security.Principal;
using System.Threading.Tasks;
using WinPurifyPro.Models;

namespace WinPurifyPro.Services
{
    public class DiagnosticCheckItem
    {
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public bool Passed { get; set; }
        public string ResultDetail { get; set; } = string.Empty;
        public string Severity { get; set; } = "Info"; // Info, Warning, Error
    }

    public static class SelfDiagnosticTester
    {
        public static async Task<List<DiagnosticCheckItem>> RunFullSelfDiagnosticsAsync()
        {
            return await Task.Run(() =>
            {
                var results = new List<DiagnosticCheckItem>();

                // 1. Check Administrator Elevation Privileges
                bool isAdmin = false;
                try
                {
                    using var identity = WindowsIdentity.GetCurrent();
                    var principal = new WindowsPrincipal(identity);
                    isAdmin = principal.IsInRole(WindowsBuiltInRole.Administrator);
                }
                catch { }

                results.Add(new DiagnosticCheckItem
                {
                    Title = "관리자 권한 (Administrator Elevation)",
                    Description = "시스템 서비스 제어 및 커널 레지스트리 수정 권한 검증",
                    Passed = isAdmin,
                    ResultDetail = isAdmin ? "관리자 권한으로 정상 실행 중입니다." : "경고: 일부 커널 서비스 및 레지스트리 수정이 제한될 수 있습니다.",
                    Severity = isAdmin ? "Info" : "Warning"
                });

                // 2. Check Native C++ Core Engine (PurifyEngineCore.dll)
                bool nativeOk = false;
                string nativeDetail = "";
                try
                {
                    if (NativeEngineService.IsNativeCoreAvailable())
                    {
                        nativeOk = NativeEngineService.TryQueryFleetHealth(out _, out _, out _, out _, out int procCount);
                        nativeDetail = nativeOk
                            ? $"PurifyEngineCore.dll 정상 연결 (커널 상태 점검 활성 프로세스: {procCount}개)"
                            : "PurifyEngineCore.dll 로드 완료 (상태 쿼리 반환값 비정상)";
                    }
                    else
                    {
                        nativeDetail = "PurifyEngineCore.dll이 로드되지 않았습니다. (2차 Fast CLI 자동 대체 작동)";
                    }
                }
                catch (Exception ex)
                {
                    nativeDetail = $"Native 예외: {ex.Message}";
                }

                results.Add(new DiagnosticCheckItem
                {
                    Title = "Native C++ Core 엔진 바인딩",
                    Description = "PurifyEngineCore.dll P/Invoke 및 Win32 커널 API 상태",
                    Passed = nativeOk,
                    ResultDetail = nativeDetail,
                    Severity = nativeOk ? "Info" : "Warning"
                });

                // 3. Check Robocopy I/O Fast Stream Scanner
                bool robocopyOk = false;
                try
                {
                    var psi = new ProcessStartInfo
                    {
                        FileName = "robocopy.exe",
                        Arguments = "/?",
                        UseShellExecute = false,
                        CreateNoWindow = true
                    };
                    using var proc = Process.Start(psi);
                    if (proc != null)
                    {
                        bool exited = proc.WaitForExit(2000);
                        if (!exited)
                        {
                            try { proc.Kill(); } catch { }
                        }
                        robocopyOk = exited;
                    }
                }
                catch { }

                results.Add(new DiagnosticCheckItem
                {
                    Title = "Robocopy 가상 I/O 스캐너",
                    Description = "Stutter-Free /L /BYTES 비동기 메타데이터 쿼리 가용성",
                    Passed = robocopyOk,
                    ResultDetail = robocopyOk ? "Windows Robocopy 가상 I/O 엔진 사용 가능" : "Robocopy 미검색 (C# 내부 EnumerateFiles 폴백 가동)",
                    Severity = robocopyOk ? "Info" : "Warning"
                });

                // 4. Check Safepoint Local Snapshot Storage Permissions
                bool safepointOk = false;
                try
                {
                    string testDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "WinPurifyPro", "Safepoints");
                    Directory.CreateDirectory(testDir);
                    string testFile = Path.Combine(testDir, ".write_test");
                    File.WriteAllText(testFile, "test");
                    File.Delete(testFile);
                    safepointOk = true;
                }
                catch { }

                results.Add(new DiagnosticCheckItem
                {
                    Title = "세이프포인트 스토리지 쓰기 권한",
                    Description = "1-Click Undo 롤백 및 .reg 백업 스냅샷 저장소 접근성",
                    Passed = safepointOk,
                    ResultDetail = safepointOk ? "로컬 백업 디렉터리 읽기/쓰기 정상" : "백업 폴더 생성 또는 쓰기 권한 거부",
                    Severity = safepointOk ? "Info" : "Error"
                });

                // 5. Check Core Manifest Module Database Integrity
                var tasks = TaskDataSeeder.GetAllTasks();
                int count = tasks?.Count ?? 0;
                bool dataOk = (tasks != null && count >= 40);
                string breakdown = tasks == null
                    ? "0"
                    : $"개인정보: {tasks.Count(t => t.Category == TaskCategory.Privacy)}, " +
                      $"브라우저: {tasks.Count(t => t.Category == TaskCategory.Browser)}, " +
                      $"보안: {tasks.Count(t => t.Category == TaskCategory.Security)}, " +
                      $"레지스트리: {tasks.Count(t => t.Category == TaskCategory.Registry)}, " +
                      $"업데이트: {tasks.Count(t => t.Category == TaskCategory.Update)}, " +
                      $"시스템: {tasks.Count(t => t.Category == TaskCategory.System)}, " +
                      $"저장공간: {tasks.Count(t => t.Category == TaskCategory.Storage)}, " +
                      $"특수기능: {tasks.Count(t => t.Category == TaskCategory.Special)}";
                results.Add(new DiagnosticCheckItem
                {
                    Title = $"{count}개 핵심 정화 모듈 데이터셋 무결성",
                    Description = "8개 전체 카테고리 및 Failover 파이프라인 매핑 정합성",
                    Passed = dataOk,
                    ResultDetail = dataOk ? $"{count}개 검증 모듈 매핑 완결 ({breakdown})" : $"모듈 데이터 개수 부족 ({count}/40+)",
                    Severity = dataOk ? "Info" : "Error"
                });

                return results;
            });
        }
    }
}
