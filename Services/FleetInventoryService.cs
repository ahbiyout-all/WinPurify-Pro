using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using WinPurifyPro.Models;

namespace WinPurifyPro.Services
{
    public class SavedFleetNodeRecord
    {
        public string Name { get; set; } = string.Empty;
        public string IpAddress { get; set; } = string.Empty;
        public int Port { get; set; } = 9874;
        public int TlsPort { get; set; } = 9874;
        public string GroupName { get; set; } = "Default";
        public string MacAddress { get; set; } = string.Empty;
        public bool TlsEnabled { get; set; } = true;
        public string TlsThumbprint { get; set; } = string.Empty;
        public string LastSeen { get; set; } = string.Empty;
    }

    public class FleetImportResult
    {
        public List<SavedFleetNodeRecord> Records { get; set; } = new List<SavedFleetNodeRecord>();
        public int SkippedCount { get; set; }
        public string Error { get; set; } = string.Empty;
    }

    /// <summary>
    /// 중앙 관제 노드 인벤토리의 로컬 영속 저장소 및 CSV/JSON 가져오기·내보내기 서비스.
    /// 보안 원칙: 클러스터 키, PIN, 토큰 등 민감 정보는 절대 저장하거나 내보내지 않습니다.
    /// </summary>
    public static class FleetInventoryService
    {
        private const long MaxImportFileBytes = 5L * 1024 * 1024; // 5 MB
        private static readonly Regex HostnameRegex = new Regex(
            @"^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$",
            RegexOptions.Compiled);
        private static readonly Regex MacHexRegex = new Regex(@"^[0-9A-Fa-f]{12}$", RegexOptions.Compiled);
        private static readonly JsonSerializerOptions JsonOptions = new JsonSerializerOptions
        {
            WriteIndented = true,
            PropertyNameCaseInsensitive = true
        };

        public static string DefaultStorePath =>
            Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "WinPurifyPro",
                "commander_nodes.json");

        public static List<SavedFleetNodeRecord> LoadNodes(string? customPath = null)
        {
            string path = string.IsNullOrWhiteSpace(customPath) ? DefaultStorePath : customPath;
            try
            {
                if (!File.Exists(path)) return new List<SavedFleetNodeRecord>();
                string json = File.ReadAllText(path, Encoding.UTF8);
                if (string.IsNullOrWhiteSpace(json)) return new List<SavedFleetNodeRecord>();

                var parsed = JsonSerializer.Deserialize<List<SavedFleetNodeRecord>>(json, JsonOptions);
                if (parsed == null) return new List<SavedFleetNodeRecord>();

                var valid = new List<SavedFleetNodeRecord>();
                var seenKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (var rec in parsed)
                {
                    var normalized = NormalizeRecord(rec);
                    if (normalized == null) continue;
                    string key = BuildNodeKey(normalized.IpAddress, normalized.TlsPort);
                    if (seenKeys.Add(key))
                    {
                        valid.Add(normalized);
                    }
                }
                return valid;
            }
            catch
            {
                return new List<SavedFleetNodeRecord>();
            }
        }

        public static bool SaveNodes(IEnumerable<RemoteNodeItem> nodes, string? customPath = null)
        {
            string path = string.IsNullOrWhiteSpace(customPath) ? DefaultStorePath : customPath;
            try
            {
                string? dir = Path.GetDirectoryName(path);
                if (!string.IsNullOrWhiteSpace(dir)) Directory.CreateDirectory(dir);

                var records = nodes
                    .Select(ToRecord)
                    .Where(r => r != null)
                    .Cast<SavedFleetNodeRecord>()
                    .GroupBy(r => BuildNodeKey(r.IpAddress, r.TlsPort), StringComparer.OrdinalIgnoreCase)
                    .Select(g => g.First())
                    .ToList();

                string json = JsonSerializer.Serialize(records, JsonOptions);
                string tempPath = $"{path}.{Guid.NewGuid():N}.tmp";
                try
                {
                    File.WriteAllText(tempPath, json, new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
                    File.Move(tempPath, path, overwrite: true);
                }
                catch
                {
                    try { if (File.Exists(tempPath)) File.Delete(tempPath); } catch { }
                    throw;
                }
                return true;
            }
            catch
            {
                return false;
            }
        }

        public static void ExportJson(string filePath, IEnumerable<RemoteNodeItem> nodes)
        {
            string? dir = Path.GetDirectoryName(filePath);
            if (!string.IsNullOrWhiteSpace(dir)) Directory.CreateDirectory(dir);

            var records = nodes
                .Select(ToRecord)
                .Where(r => r != null)
                .Cast<SavedFleetNodeRecord>()
                .ToList();

            string json = JsonSerializer.Serialize(records, JsonOptions);
            File.WriteAllText(filePath, json, new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
        }

        public static void ExportCsv(string filePath, IEnumerable<RemoteNodeItem> nodes)
        {
            string? dir = Path.GetDirectoryName(filePath);
            if (!string.IsNullOrWhiteSpace(dir)) Directory.CreateDirectory(dir);

            var sb = new StringBuilder();
            sb.AppendLine("Name,IpAddress,Port,TlsPort,GroupName,MacAddress,TlsEnabled,TlsThumbprint,LastSeen");
            foreach (var node in nodes)
            {
                var r = ToRecord(node);
                if (r == null) continue;
                sb.AppendLine(string.Join(",",
                    EscapeCsvCell(r.Name),
                    EscapeCsvCell(r.IpAddress),
                    r.Port,
                    r.TlsPort,
                    EscapeCsvCell(r.GroupName),
                    EscapeCsvCell(r.MacAddress),
                    r.TlsEnabled ? "true" : "false",
                    EscapeCsvCell(r.TlsThumbprint),
                    EscapeCsvCell(r.LastSeen)));
            }
            File.WriteAllText(filePath, sb.ToString(), new UTF8Encoding(encoderShouldEmitUTF8Identifier: true));
        }

        public static FleetImportResult ImportFromFile(string filePath)
        {
            var result = new FleetImportResult();
            try
            {
                if (string.IsNullOrWhiteSpace(filePath) || !File.Exists(filePath))
                {
                    result.Error = "파일을 찾을 수 없습니다.";
                    return result;
                }

                var info = new FileInfo(filePath);
                if (info.Length > MaxImportFileBytes)
                {
                    result.Error = "가져오기 파일 크기가 5MB 제한을 초과했습니다.";
                    return result;
                }

                string raw = File.ReadAllText(filePath, Encoding.UTF8);
                if (raw.Length > 0 && raw[0] == '\uFEFF')
                {
                    raw = raw.Substring(1);
                }

                string ext = Path.GetExtension(filePath).ToLowerInvariant();
                if (ext == ".json" || raw.TrimStart().StartsWith("["))
                {
                    ParseJsonRecords(raw, result);
                }
                else if (ext == ".csv" || ext == ".txt")
                {
                    ParseCsvRecords(raw, result);
                }
                else
                {
                    result.Error = "지원하지 않는 파일 형식입니다. (.csv 또는 .json만 가능)";
                }
            }
            catch (Exception ex)
            {
                result.Error = $"파일 파싱 오류: {ex.Message}";
            }
            return result;
        }

        private static void ParseJsonRecords(string raw, FleetImportResult result)
        {
            var parsed = JsonSerializer.Deserialize<List<SavedFleetNodeRecord>>(raw, JsonOptions);
            if (parsed == null)
            {
                result.Error = "JSON 배열 형식이 올바르지 않습니다.";
                return;
            }

            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var item in parsed)
            {
                var normalized = NormalizeRecord(item);
                if (normalized == null)
                {
                    result.SkippedCount++;
                    continue;
                }
                string key = BuildNodeKey(normalized.IpAddress, normalized.TlsPort);
                if (seen.Add(key))
                {
                    result.Records.Add(normalized);
                }
                else
                {
                    result.SkippedCount++;
                }
            }
        }

        private static void ParseCsvRecords(string raw, FleetImportResult result)
        {
            var rows = ParseCsvRows(raw);
            if (rows.Count == 0)
            {
                result.Error = "CSV 파일이 비어 있습니다.";
                return;
            }

            var header = rows[0].Select(h => StripFormulaPrefix(h).Trim().ToLowerInvariant()).ToList();
            int idxName = FindColumn(header, "name", "hostname", "pc", "노드명", "이름");
            int idxIp = FindColumn(header, "ipaddress", "ip", "host", "address", "ip주소");
            int idxPort = FindColumn(header, "port", "httpport");
            int idxTlsPort = FindColumn(header, "tlsport", "httpsport");
            int idxGroup = FindColumn(header, "groupname", "group", "그룹");
            int idxMac = FindColumn(header, "macaddress", "mac", "mac주소");
            int idxTlsEnabled = FindColumn(header, "tlsenabled", "tls");
            int idxThumb = FindColumn(header, "tlsthumbprint", "thumbprint");
            int idxSeen = FindColumn(header, "lastseen");

            int startRow = 1;
            if (idxIp < 0)
            {
                // 헤더가 없는 단순 목록(IP 또는 Name,IP,Group,MAC) 허용
                if (rows[0].Count == 1 && IsValidIpOrHost(StripFormulaPrefix(rows[0][0]).Trim()))
                {
                    idxIp = 0;
                    startRow = 0;
                }
                else if (rows[0].Count >= 2 && IsValidIpOrHost(StripFormulaPrefix(rows[0][1]).Trim()))
                {
                    idxName = 0;
                    idxIp = 1;
                    idxGroup = rows[0].Count > 2 ? 2 : -1;
                    idxMac = rows[0].Count > 3 ? 3 : -1;
                    startRow = 0;
                }
                else
                {
                    result.Error = "CSV에서 IpAddress(또는 ip/host) 컬럼을 찾을 수 없습니다.";
                    return;
                }
            }

            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            for (int i = startRow; i < rows.Count; i++)
            {
                var cols = rows[i];
                if (cols.All(string.IsNullOrWhiteSpace)) continue;

                string GetCol(int idx) => (idx >= 0 && idx < cols.Count) ? StripFormulaPrefix(cols[idx]).Trim() : string.Empty;

                string rawPort = GetCol(idxPort);
                string rawTlsPort = GetCol(idxTlsPort);
                int parsedPort = TryParsePort(!string.IsNullOrWhiteSpace(rawPort) ? rawPort : rawTlsPort, 9874);
                int parsedTlsPort = TryParsePort(!string.IsNullOrWhiteSpace(rawTlsPort) ? rawTlsPort : rawPort, parsedPort);

                var candidate = new SavedFleetNodeRecord
                {
                    Name = GetCol(idxName),
                    IpAddress = GetCol(idxIp),
                    Port = parsedPort,
                    TlsPort = parsedTlsPort,
                    GroupName = GetCol(idxGroup),
                    MacAddress = GetCol(idxMac),
                    TlsEnabled = ParseBoolOrDefault(GetCol(idxTlsEnabled), true),
                    TlsThumbprint = GetCol(idxThumb),
                    LastSeen = GetCol(idxSeen)
                };

                var normalized = NormalizeRecord(candidate);
                if (normalized == null)
                {
                    result.SkippedCount++;
                    continue;
                }

                string key = BuildNodeKey(normalized.IpAddress, normalized.TlsPort);
                if (seen.Add(key))
                {
                    result.Records.Add(normalized);
                }
                else
                {
                    result.SkippedCount++;
                }
            }
        }

        public static SavedFleetNodeRecord? ToRecord(RemoteNodeItem node)
        {
            if (node == null) return null;
            return NormalizeRecord(new SavedFleetNodeRecord
            {
                Name = node.Name,
                IpAddress = node.IpAddress,
                Port = node.Port > 0 ? node.Port : 9874,
                TlsPort = node.TlsPort > 0 ? node.TlsPort : 9874,
                GroupName = node.GroupName,
                MacAddress = node.MacAddress,
                TlsEnabled = node.TlsEnabled,
                TlsThumbprint = node.TlsThumbprint,
                LastSeen = node.LastSeen
            });
        }

        public static void MergeNodeMetadata(RemoteNodeItem target, SavedFleetNodeRecord incoming)
        {
            if (!string.IsNullOrWhiteSpace(incoming.Name)) target.Name = incoming.Name;
            if (!string.IsNullOrWhiteSpace(incoming.GroupName)) target.GroupName = incoming.GroupName;
            if (!string.IsNullOrWhiteSpace(incoming.MacAddress)) target.MacAddress = incoming.MacAddress;
            if (incoming.Port >= 1 && incoming.Port <= 65535) target.Port = incoming.Port;
            if (incoming.TlsPort >= 1 && incoming.TlsPort <= 65535) target.TlsPort = incoming.TlsPort;
            target.TlsEnabled = incoming.TlsEnabled;
            if (!string.IsNullOrWhiteSpace(incoming.TlsThumbprint) && string.IsNullOrWhiteSpace(target.TlsThumbprint))
            {
                target.TlsThumbprint = incoming.TlsThumbprint;
            }
            if (!string.IsNullOrWhiteSpace(incoming.LastSeen) && string.IsNullOrWhiteSpace(target.LastSeen))
            {
                target.LastSeen = incoming.LastSeen;
            }
        }

        public static string BuildNodeKey(string ipAddress, int tlsPort) =>
            $"{(ipAddress ?? string.Empty).Trim().ToLowerInvariant()}:{(tlsPort >= 1 && tlsPort <= 65535 ? tlsPort : 9874)}";

        public static string NormalizeMacAddress(string? mac)
        {
            if (string.IsNullOrWhiteSpace(mac)) return string.Empty;
            string hexOnly = Regex.Replace(mac.Trim(), @"[:\-\.\s]", string.Empty);
            if (!MacHexRegex.IsMatch(hexOnly)) return string.Empty;

            var parts = new string[6];
            for (int i = 0; i < 6; i++)
            {
                parts[i] = hexOnly.Substring(i * 2, 2).ToUpperInvariant();
            }
            return string.Join(":", parts);
        }

        public static bool IsValidIpOrHost(string? value)
        {
            if (string.IsNullOrWhiteSpace(value)) return false;
            string trimmed = value.Trim();
            if (IPAddress.TryParse(trimmed, out _)) return true;
            return HostnameRegex.IsMatch(trimmed);
        }

        public static bool TryParseHostPort(string? rawInput, int defaultPort, out string host, out int port, out string error)
        {
            host = string.Empty;
            port = defaultPort;
            error = string.Empty;

            string trimmed = (rawInput ?? string.Empty).Trim();
            if (string.IsNullOrWhiteSpace(trimmed))
            {
                error = "IP 주소 또는 호스트명을 입력하세요.";
                return false;
            }

            if (trimmed.StartsWith("[", StringComparison.Ordinal))
            {
                int closeIdx = trimmed.IndexOf(']');
                if (closeIdx < 0)
                {
                    error = "IPv6 대괄호 형식이 올바르지 않습니다. (예: [::1]:9874)";
                    return false;
                }
                host = trimmed.Substring(1, closeIdx - 1).Trim();
                string remainder = trimmed.Substring(closeIdx + 1).Trim();
                if (!string.IsNullOrEmpty(remainder))
                {
                    if (!remainder.StartsWith(":", StringComparison.Ordinal))
                    {
                        error = "포트 구분자는 ':' 이어야 합니다. (예: [::1]:9874)";
                        return false;
                    }
                    string portText = remainder.Substring(1).Trim();
                    if (!int.TryParse(portText, out int parsedPort) || parsedPort < 1 || parsedPort > 65535)
                    {
                        error = $"유효하지 않은 포트 번호입니다: '{portText}' (1~65535)";
                        return false;
                    }
                    port = parsedPort;
                }
            }
            else if (IPAddress.TryParse(trimmed, out _))
            {
                // Bare IPv4 or bare IPv6 (e.g. ::1, fe80::1)
                host = trimmed;
            }
            else
            {
                int firstColon = trimmed.IndexOf(':');
                int lastColon = trimmed.LastIndexOf(':');
                if (firstColon >= 0 && firstColon == lastColon)
                {
                    host = trimmed.Substring(0, firstColon).Trim();
                    string portText = trimmed.Substring(firstColon + 1).Trim();
                    if (!int.TryParse(portText, out int parsedPort) || parsedPort < 1 || parsedPort > 65535)
                    {
                        error = $"유효하지 않은 포트 번호입니다: '{portText}' (1~65535)";
                        return false;
                    }
                    port = parsedPort;
                }
                else
                {
                    host = trimmed;
                }
            }

            if (!IsValidIpOrHost(host))
            {
                error = $"유효하지 않은 IP/호스트명 형식입니다: '{host}'";
                return false;
            }

            return true;
        }

        private static SavedFleetNodeRecord? NormalizeRecord(SavedFleetNodeRecord? rec)
        {
            if (rec == null) return null;
            string ip = StripFormulaPrefix(rec.IpAddress).Trim();
            if (!IsValidIpOrHost(ip)) return null;

            int port = (rec.Port >= 1 && rec.Port <= 65535) ? rec.Port : 9874;
            int tlsPort = (rec.TlsPort >= 1 && rec.TlsPort <= 65535) ? rec.TlsPort : port;
            string group = StripFormulaPrefix(rec.GroupName).Trim();
            if (string.IsNullOrWhiteSpace(group)) group = "Default";

            string name = StripFormulaPrefix(rec.Name).Trim();
            if (string.IsNullOrWhiteSpace(name)) name = $"Node-{ip}";

            string mac = NormalizeMacAddress(StripFormulaPrefix(rec.MacAddress));
            string thumb = StripFormulaPrefix(rec.TlsThumbprint).Trim();
            if (thumb.Length > 128) thumb = thumb.Substring(0, 128);

            return new SavedFleetNodeRecord
            {
                Name = name.Length > 80 ? name.Substring(0, 80) : name,
                IpAddress = ip,
                Port = port,
                TlsPort = tlsPort,
                GroupName = group.Length > 40 ? group.Substring(0, 40) : group,
                MacAddress = mac,
                TlsEnabled = rec.TlsEnabled,
                TlsThumbprint = thumb,
                LastSeen = StripFormulaPrefix(rec.LastSeen).Trim()
            };
        }

        private static int FindColumn(List<string> headers, params string[] candidates)
        {
            foreach (var c in candidates)
            {
                int idx = headers.IndexOf(c);
                if (idx >= 0) return idx;
            }
            return -1;
        }

        private static int TryParsePort(string text, int fallback)
        {
            if (int.TryParse(text, out int port) && port >= 1 && port <= 65535) return port;
            return fallback;
        }

        private static bool ParseBoolOrDefault(string text, bool fallback)
        {
            if (string.IsNullOrWhiteSpace(text)) return fallback;
            if (bool.TryParse(text, out bool b)) return b;
            if (text == "1" || text.Equals("yes", StringComparison.OrdinalIgnoreCase)) return true;
            if (text == "0" || text.Equals("no", StringComparison.OrdinalIgnoreCase)) return false;
            return fallback;
        }

        private static string StripFormulaPrefix(string? value)
        {
            if (string.IsNullOrEmpty(value)) return string.Empty;
            if (value.Length >= 2 && value[0] == '\'' &&
                (value[1] == '=' || value[1] == '+' || value[1] == '-' || value[1] == '@' || value[1] == '\t' || value[1] == '\r'))
            {
                return value.Substring(1);
            }
            return value;
        }

        private static string EscapeCsvCell(string? value)
        {
            string s = value ?? string.Empty;
            if (s.Length > 0 && (s[0] == '=' || s[0] == '+' || s[0] == '-' || s[0] == '@' || s[0] == '\t' || s[0] == '\r'))
            {
                s = "'" + s;
            }
            s = s.Replace("\"", "\"\"");
            return (s.Contains(',') || s.Contains('"') || s.Contains('\n') || s.Contains('\r'))
                ? $"\"{s}\""
                : s;
        }

        private static List<List<string>> ParseCsvRows(string content)
        {
            var rows = new List<List<string>>();
            var currentRow = new List<string>();
            var cell = new StringBuilder();
            bool inQuotes = false;

            for (int i = 0; i < content.Length; i++)
            {
                char ch = content[i];
                if (inQuotes)
                {
                    if (ch == '"')
                    {
                        if (i + 1 < content.Length && content[i + 1] == '"')
                        {
                            cell.Append('"');
                            i++;
                        }
                        else
                        {
                            inQuotes = false;
                        }
                    }
                    else
                    {
                        cell.Append(ch);
                    }
                }
                else
                {
                    if (ch == '"')
                    {
                        inQuotes = true;
                    }
                    else if (ch == ',')
                    {
                        currentRow.Add(cell.ToString());
                        cell.Clear();
                    }
                    else if (ch == '\r')
                    {
                        if (i + 1 < content.Length && content[i + 1] == '\n') i++;
                        currentRow.Add(cell.ToString());
                        cell.Clear();
                        rows.Add(currentRow);
                        currentRow = new List<string>();
                    }
                    else if (ch == '\n')
                    {
                        currentRow.Add(cell.ToString());
                        cell.Clear();
                        rows.Add(currentRow);
                        currentRow = new List<string>();
                    }
                    else
                    {
                        cell.Append(ch);
                    }
                }
            }

            if (cell.Length > 0 || currentRow.Count > 0)
            {
                currentRow.Add(cell.ToString());
                rows.Add(currentRow);
            }

            return rows;
        }
    }
}
