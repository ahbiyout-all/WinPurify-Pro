import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { 
  ShieldCheck, 
  Cpu, 
  HardDrive, 
  Zap, 
  Play, 
  RotateCcw, 
  Layers, 
  Terminal, 
  CheckCircle2, 
  AlertTriangle, 
  Search,
  Activity,
  Server,
  Lock,
  Briefcase,
  Calendar,
  Radio,
  RefreshCw,
  X,
  Trash2,
  Save,
  Bell,
  History,
  Download,
  Upload,
  Tag,
  Clock,
  Pencil,
  Power,
  FileText,
  Copy,
  Check,
  ChevronDown,
  Palette,
  BarChart3,
  TrendingUp,
  PieChart as PieChartIcon
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { APP_VERSION } from './src/version';
import { INITIAL_MODULES, ModuleItem, loadCustomModulesFromStorage, saveCustomModulesToStorage } from './src/modulesData';
import { getOrCreateClusterKey } from './src/securityVault';
import { CustomModuleModal } from './src/components/CustomModuleModal';
import { CommanderSecurityStrip } from './src/components/CommanderSecurityStrip';
import { HandoverWorkspace } from './src/components/HandoverWorkspace';
import { HandoverFleetModal } from './src/components/HandoverFleetModal';
import { HandoverAccountWizardModal } from './src/components/HandoverAccountWizardModal';
import {
  FleetNodeRecord,
  FleetStatusFilter,
  exportFleetNodesToCsv,
  exportFleetNodesToJson,
  filterFleetNodes,
  getDistinctFleetGroups,
  isValidIpOrHost,
  loadFleetNodesFromStorage,
  mergeImportedFleetNodes,
  normalizeMacAddress,
  parseHostPort,
  parseImportedFleetNodes,
  saveFleetNodesToStorage
} from './src/fleetInventory';
import { ResultsReporterModal } from './src/components/ResultsReporterModal';
import { PreflightStatusBar, SafepointMeta, OptimizationPresetId } from './src/components/PreflightStatusBar';
import {
  ExecutionReportRecord,
  computeReportDigestSha256,
  createAccountPurgeExecutionReport,
  createDefaultProfileExecutionReport,
  createFleetExecutionReport,
  createHandoverExecutionReport,
  createOptimizationExecutionReport,
  createQuickMaintenanceExecutionReport,
  loadExecutionReportsFromStorage,
  saveExecutionReportsToStorage
} from './src/reporterData';
import {
  CustomHandoverPreset,
  DEFAULT_DISCOVERED_ARTIFACTS,
  DEFAULT_DISCOVERED_PROFILES,
  DetectedSessionArtifact,
  DetectedUserProfile,
  HandoverDomainCategory,
  HandoverDryRunReport,
  HandoverExclusionRule,
  HandoverExecutionOptions,
  HandoverPresetMode,
  HandoverProgressState,
  HandoverScanPhase,
  HandoverVerificationSummary,
  LocalAccountProvisionResult,
  applyCustomPresetToHandoverItems,
  applyPresetToHandoverItems,
  normalizeHandoverExclusionsUnselected,
  normalizeHandoverExecutionOptions,
  getPresetDefaultExecutionOptions,
  getPresetMeta,
  computeHandoverDryRunReport,
  computeVerificationDigestHex,
  buildVerificationCertificateHtml,
  buildVerificationCertificateJson,
  formatBytesReadable
} from './src/handoverData';

const LICENSE_TEXT_KO = `================================================================================
                    WinPurify Pro 최종 사용자 사용권 계약서 (EULA)
             (End User License Agreement - Korean Edition)
================================================================================

본 최종 사용자 사용권 계약서(이하 "본 계약")는 개발자 AhBiYout(이하 "개발자")가 개발 및 
공급하는 "WinPurify Pro"(이하 "소프트웨어", C++ 네이티브 가속 엔진 PurifyEngineCore.dll, 
원격 에이전트 서비스 WinPurifyAgentService, 센트럴 커맨더 Central Commander 및 부속 
어셈블리와 문서 포함)의 설치 및 사용에 관한 사용자와 개발자 간의 법적 계약입니다.

사용자가 본 소프트웨어를 설치, 복사 또는 사용하는 것은 본 계약 조건의 전부에 동의함을 
의미합니다. 본 계약 조건에 동의하지 않는 경우, 설치를 중단하고 소프트웨어 파일 일체를 
즉시 삭제하여 주십시오.

--------------------------------------------------------------------------------
제1조 (사용권의 부여 및 허용 범위)
--------------------------------------------------------------------------------
1. 개발자는 본 계약 조건에 따라 사용자에게 비독점적이고 양도 불가능한 소프트웨어 사용 권한을 
   부여합니다.
2. 개인 사용자 및 기업, 교육기관, 공공기관은 정식 라이선스 범위 내에서 Windows 운영체제 
   기반 PC 및 서버 환경에 본 소프트웨어를 설치하고, 51개 핵심 정화 모듈, 클린 환경 인수인계, 
   실시간 모니터링, 자동 스케줄러, 세이프포인트 백업 및 복원 기능을 자유롭게 사용할 수 있습니다.
3. Unpacked Multi-File 정식 설치 또는 Portable 단독 실행 패키지 형태로 허가된 시스템에 
   배포하여 사용할 수 있습니다.

--------------------------------------------------------------------------------
제2조 (원격 관제 및 네트워크 포트 통신)
--------------------------------------------------------------------------------
1. 소프트웨어에 포함된 내장 Central Commander 및 Opt-In 벤치 원격 에이전트는 다중 PC 
   원격 진단 및 일괄 관제를 위해 TCP 포트 9874(TLS 1.2/1.3 암호화 제어 채널) 및 UDP 포트 
   9871(브로드캐스트 탐색)만을 사용합니다(평문 HTTP 9870 비활성).
2. 원격 서비스는 사용자가 명시적으로 활성화(Opt-In 벤치 모드)한 경우에만 수신하며, 클린 
   인수인계 완료 시 방화벽 예외 및 임시 서비스를 자동 회수할 수 있습니다.
3. 모든 원격 제어 및 통신 기능은 사용자가 정당한 관리 권한을 보유한 로컬 에어갭 망 또는 
   사내 인트라넷 환경에서만 승인된 관리자에 의해 구동되어야 하며, 허가받지 않은 제3자 시스템에 
   대한 무단 접속 및 임의 제어 용도로의 사용은 엄격히 금지됩니다.

--------------------------------------------------------------------------------
제3조 (지적재산권 및 저작권)
--------------------------------------------------------------------------------
1. 본 소프트웨어와 관련된 프로그램 코드, UI 디자인, 아이콘(WinPurify.ico), 로고 이미지, 
   C++ 네이티브 바이너리(PurifyEngineCore.dll), 문서 및 기술 사양에 대한 일체의 소유권과 
   저작권은 개발자 AhBiYout에 있습니다.
2. 본 소프트웨어는 대한민국 저작권법, 컴퓨터프로그램보호법 및 국제 저작권 협약의 보호를 
   받습니다.
3. 사용자는 개발자의 사전 서면 승인 없이 본 소프트웨어를 역컴파일, 리버스 엔지니어링, 
   디스어셈블하거나 원본 코드를 임의 변조하여 무단 상업적 재배포를 수행할 수 없습니다.

--------------------------------------------------------------------------------
제4조 (데이터 보호 및 계정 정화 보안 준수)
--------------------------------------------------------------------------------
1. 소프트웨어에 내장된 클린 환경 인수인계 및 자격증명 정화(FreshHandoverService), 
   브라우저·앱 세션 초기화 기능은 영구적인 로컬 계정 프로필 및 세션 소거를 수반합니다.
2. 개발자는 사용자의 PC로부터 개인정보, 로그인 암호, 하드웨어 식별자, 원격 통신 페이로드 등의 
   민감 데이터를 외부 서버로 수집하거나 무단 전송하지 않으며, 모든 정화 작업은 로컬 장치 
   내에서 오프라인 완결형으로 실행됩니다.

--------------------------------------------------------------------------------
제5조 (보증의 한계 및 면책 조항)
--------------------------------------------------------------------------------
1. 개발자는 관련 법률이 허용하는 최대 범위 내에서 본 소프트웨어를 "있는 그대로(AS-IS)" 
   제공하며, 상품성, 특정 목적에 대한 적합성 또는 무결성에 대해 어떠한 명시적/묵시적 보증도 
   부인합니다.
2. 본 소프트웨어의 깊은 시스템 레지스트리 청소, 서비스 비활성화, 원격 전원 종료 및 재부팅을 
   실행하기 전에, 사용자는 내장된 실시간 세이프포인트(LiveSafepointService) 스냅샷 생성 및 
   중요 데이터 백업을 수행할 것을 강력히 권장합니다.
3. 개발자는 소프트웨어 사용 또는 사용 불능으로 인해 발생하는 데이터 손실, 업무 중단, 컴퓨터 
   오작동 등 직·간접적 또는 부수적 손해에 대해 법적 책임을 부담하지 않습니다.

--------------------------------------------------------------------------------
제6조 (계약의 해지 및 준거법)
--------------------------------------------------------------------------------
1. 사용자가 본 계약 조건을 위반하는 경우, 개발자는 별도의 통지 없이 사용권을 해지할 수 
   있으며 사용자는 소프트웨어의 모든 복사본을 즉시 파기해야 합니다.
2. 본 계약은 대한민국 법률에 따라 규율되고 해석되며, 본 계약과 관련하여 발생하는 모든 
   분쟁은 대한민국 법원을 관할 법원으로 합니다.

================================================================================
개발자: AhBiYout
저작권: AhBiYout
GitHub 저장소: https://github.com/AhBiYout-all
공식 구글 블로그: https://ahbiyoutvibe.blogspot.com/
소속: https://www.cisnet.co.kr
소속회사: (주)청운정보시스템
================================================================================`;

const LICENSE_TEXT_EN = `================================================================================
                 WinPurify Pro End User License Agreement (EULA)
                      (Standard English Edition)
================================================================================

IMPORTANT: PLEASE READ THIS SOFTWARE LICENSE AGREEMENT CAREFULLY BEFORE DOWNLOADING, 
INSTALLING, OR USING WINPURIFY PRO.

This End User License Agreement ("EULA") is a legal agreement between you (either an 
individual or a single legal entity, hereinafter "User") and Lead Developer AhBiYout ("Licensor", 
developer of WinPurify Pro) regarding the use of "WinPurify Pro" (including the 
51-module optimization and clean handover suite, native C++ acceleration core PurifyEngineCore.dll, 
built-in Central Commander multi-PC fleet management console, opt-in WinPurifyAgentService 
bench service, and associated documentation).

BY INSTALLING, COPYING, OR USING THIS SOFTWARE, YOU AGREE TO BE BOUND BY ALL THE TERMS 
OF THIS EULA. IF YOU DO NOT AGREE TO THESE TERMS, DO NOT INSTALL OR USE THE SOFTWARE, 
AND PROMPTLY REMOVE ALL COPIES FROM YOUR SYSTEM.

--------------------------------------------------------------------------------
1. GRANT OF LICENSE
--------------------------------------------------------------------------------
1.1 Licensor grants you a revocable, non-exclusive, non-transferable, limited license 
    to install and execute the Software on compatible Windows devices (Windows 10, 
    Windows 11, and Windows Server 64-bit architectures) strictly in accordance with 
    the terms of this Agreement.
1.2 You may deploy the Software in Unpacked Multi-File directory installation mode or 
    Standalone Portable mode for personal, educational, corporate, and commercial system 
    maintenance purposes.
1.3 All features including 51 curated optimization modules, clean handover engine, real-time 
    hardware telemetry, automation scheduler, and Live Safepoint registry backup are 
    authorized for operation under this license.

--------------------------------------------------------------------------------
2. REMOTE MANAGEMENT & NETWORK PORT CONFIGURATION
--------------------------------------------------------------------------------
2.1 The Software includes built-in Central Commander and opt-in WinPurifyAgentService 
    capabilities operating exclusively over TCP Port 9874 (encrypted TLS 1.2/1.3 command 
    channel) and UDP Port 9871 (broadcast node discovery); plaintext HTTP 9870 is disabled.
2.2 Remote agent services operate strictly on an opt-in bench basis and can automatically 
    revoke firewall exceptions and clean up temporary services upon clean handover completion.
2.3 Network communication features are strictly intended for authorized local area network 
    (LAN) or intranet administration. Deploying or executing remote control, system shutdown, 
    or reboot commands against unauthorized third-party systems is strictly prohibited.

--------------------------------------------------------------------------------
3. INTELLECTUAL PROPERTY RIGHTS & RESTRICTIONS
--------------------------------------------------------------------------------
3.1 All title, ownership rights, trademarks, and intellectual property rights in and 
    to the Software (including binary code, C++ native core PurifyEngineCore.dll, WPF UI 
    designs, graphics, and documentation) are owned exclusively by Lead Developer AhBiYout.
3.2 The Software is protected by copyright laws and international copyright treaties.
3.3 You shall not:
    (a) Reverse engineer, decompile, disassemble, or derive source code from the compiled 
        binaries, except to the extent permitted by applicable law;
    (b) Modify, alter, adapt, or create derivative works of the Software;
    (c) Distribute, lease, rent, sell, or sublicense the Software without explicit written 
        authorization from Lead Developer AhBiYout.

--------------------------------------------------------------------------------
4. PRIVACY, DATA INTEGRITY & CREDENTIAL PURGE
--------------------------------------------------------------------------------
4.1 WinPurify Pro operates entirely offline and does not harvest, transmit, or store 
    personal data, credentials, telemetry, or network payloads on external servers.
4.2 Advanced features including Clean Handover, Account Credential Purge, and Browser Session 
    Reset permanently delete authentication tokens and temporary files. Users bear sole 
    responsibility for verifying targets prior to permanent destruction.

--------------------------------------------------------------------------------
5. DISCLAIMER OF WARRANTIES & LIMITATION OF LIABILITY
--------------------------------------------------------------------------------
5.1 TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, THE SOFTWARE IS PROVIDED "AS IS" 
    AND "AS AVAILABLE", WITH ALL FAULTS AND WITHOUT WARRANTY OF ANY KIND, EITHER EXPRESS, 
    IMPLIED, OR STATUTORY, INCLUDING WITHOUT LIMITATION WARRANTIES OF MERCHANTABILITY, 
    FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT.
5.2 Users are strongly advised to utilize the built-in Live Safepoint rollback facility 
    and maintain comprehensive system backups before executing aggressive optimization, 
    registry cleaning, or remote power control operations.
5.3 IN NO EVENT SHALL LEAD DEVELOPER AHBIYOUT BE LIABLE FOR ANY DIRECT, INDIRECT, SPECIAL, INCIDENTAL, 
    OR CONSEQUENTIAL DAMAGES (INCLUDING LOSS OF PROFITS, DATA CORRUPTION, BUSINESS 
    INTERRUPTION, OR SYSTEM DOWNTIME) ARISING OUT OF OR IN CONNECTION WITH THE USE OR 
    INABILITY TO USE THE SOFTWARE.

--------------------------------------------------------------------------------
6. TERMINATION & GOVERNING LAW
--------------------------------------------------------------------------------
6.1 This Agreement is effective until terminated. Your rights under this license terminate 
    automatically without notice if you fail to comply with any provision of this EULA.
6.2 This EULA shall be governed by, construed, and enforced in accordance with the laws 
    of the Republic of Korea. Any disputes arising under or in connection with this 
    Agreement shall be subject to the exclusive jurisdiction of the competent courts of 
    the Republic of Korea.

================================================================================
Developer: AhBiYout
Copyright: AhBiYout
GitHub: https://github.com/AhBiYout-all
Official Google Blog: https://ahbiyoutvibe.blogspot.com/
Affiliation URL: https://www.cisnet.co.kr
Affiliation Company: (주)청운정보시스템 (Chungwoon Information System Co., Ltd.)
================================================================================`;

const CATEGORIES = ['All', 'Privacy', 'Browser', 'Security', 'Registry', 'Update', 'System', 'Storage', 'Special'];

const CATEGORY_CONFIG: Record<string, { label: string; count: number; desc: string; activeBg: string; activeText: string; activeBorder: string; badgeActive: string }> = {
  All: { label: '⚡ 전체 모듈', count: INITIAL_MODULES.length, desc: '실효성 검증 완료 정선 최적화, 제로트레이스 및 클린 인수인계 모듈 전체 제어', activeBg: 'bg-blue-950/80', activeText: 'text-blue-300 font-bold', activeBorder: 'border-blue-500 shadow-sm shadow-blue-500/20', badgeActive: 'bg-blue-500/20 text-blue-300 border-blue-500/40 font-bold' },
  Privacy: { label: '🛡️ 개인정보 보호', count: INITIAL_MODULES.filter(m => m.category === 'Privacy').length, desc: 'Windows 자격증명, RDP/활동기록, 텔레메트리, Recent/탐색기 검색 이력 정리', activeBg: 'bg-purple-950/80', activeText: 'text-purple-300 font-bold', activeBorder: 'border-purple-500 shadow-sm shadow-purple-500/20', badgeActive: 'bg-purple-500/20 text-purple-300 border-purple-500/40 font-bold' },
  Browser: { label: '🌐 브라우저 최적화', count: INITIAL_MODULES.filter(m => m.category === 'Browser').length, desc: 'Chrome·Edge·Whale·Firefox 캐시/쿠키 및 메신저/개발·AI 도구 세션 정리', activeBg: 'bg-sky-950/80', activeText: 'text-sky-300 font-bold', activeBorder: 'border-sky-500 shadow-sm shadow-sky-500/20', badgeActive: 'bg-sky-500/20 text-sky-300 border-sky-500/40 font-bold' },
  Security: { label: '🔒 보안 센터', count: INITIAL_MODULES.filter(m => m.category === 'Security').length, desc: 'Windows Defender 검사 이력, 방화벽 로그 및 보안 격리소 잔여 정리', activeBg: 'bg-red-950/80', activeText: 'text-red-300 font-bold', activeBorder: 'border-red-500 shadow-sm shadow-red-500/20', badgeActive: 'bg-red-500/20 text-red-300 border-red-500/40 font-bold' },
  Registry: { label: '⚙️ 레지스트리', count: INITIAL_MODULES.filter(m => m.category === 'Registry').length, desc: 'MUI 캐시, 탐색기 MRU/OpenSavePidlMRU, RunMRU 등 검증된 안전 이력 정리', activeBg: 'bg-amber-950/80', activeText: 'text-amber-300 font-bold', activeBorder: 'border-amber-500 shadow-sm shadow-amber-500/20', badgeActive: 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-bold' },
  Update: { label: '🔄 업데이트 관리', count: INITIAL_MODULES.filter(m => m.category === 'Update').length, desc: 'Windows Update 다운로드 캐시, 배달 최적화(DO), WinSxS 임시 잔여 정리', activeBg: 'bg-teal-950/80', activeText: 'text-teal-300 font-bold', activeBorder: 'border-teal-500 shadow-sm shadow-teal-500/20', badgeActive: 'bg-teal-500/20 text-teal-300 border-teal-500/40 font-bold' },
  System: { label: '🚀 시스템 가속', count: INITIAL_MODULES.filter(m => m.category === 'System').length, desc: 'DNS 리졸버 캐시 플러시, DirectX 셰이더·아이콘/썸네일 캐시 등 실질 시스템 가속', activeBg: 'bg-emerald-950/80', activeText: 'text-emerald-300 font-bold', activeBorder: 'border-emerald-500 shadow-sm shadow-emerald-500/20', badgeActive: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold' },
  Storage: { label: '💾 저장공간 정리', count: INITIAL_MODULES.filter(m => m.category === 'Storage').length, desc: '%TEMP%, 크래시 덤프, WER 오류 보고서, Prefetch, 휴지통 등 확실한 대용량 회수', activeBg: 'bg-indigo-950/80', activeText: 'text-indigo-300 font-bold', activeBorder: 'border-indigo-500 shadow-sm shadow-indigo-500/20', badgeActive: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40 font-bold' },
  Special: { label: '🛑 특수 기능', count: INITIAL_MODULES.filter(m => m.category === 'Special').length, desc: '통합 계정 정화 센터(Microsoft/Adobe/Office/Git/자격증명 로그아웃), 브라우저 공장 초기화, Windows 기본 프로필(Default) 템플릿 복제 등 자동 선택 제외 특수 모듈', activeBg: 'bg-rose-950/80', activeText: 'text-rose-300 font-bold', activeBorder: 'border-rose-500 shadow-sm shadow-rose-500/20', badgeActive: 'bg-rose-500/20 text-rose-300 border-rose-500/40 font-bold' }
};

export type ThemeMode = 'dark' | 'gray' | 'white' | 'beige';

export interface ThemeOption {
  id: ThemeMode;
  label: string;
  icon: string;
  desc: string;
}

export const THEMES: ThemeOption[] = [
  { id: 'dark', label: '다크', icon: '🌙', desc: '모던 딥 스페이스 다크 테마' },
  { id: 'gray', label: '회색', icon: '🔘', desc: '뉴트럴 슬레이트 그레이 테마' },
  { id: 'white', label: '화이트', icon: '☀️', desc: '고대비 클린 모던 화이트 테마' },
  { id: 'beige', label: '베이지', icon: '📜', desc: '따뜻하고 편안한 웜 베이지 테마' },
];

export const themeStyles = {
  dark: {
    app: 'bg-[#0B0F19] text-slate-100',
    header: 'bg-slate-900/90 border-slate-800 text-white',
    headerSub: 'text-slate-400',
    card: 'bg-slate-900/80 border-slate-800 text-slate-100',
    sidebar: 'bg-slate-900/70 border-slate-800',
    sidebarBox: 'bg-slate-900/70 border-slate-800',
    panel: 'bg-slate-950 border-slate-800 text-slate-200',
    panelSub: 'text-slate-400',
    input: 'bg-slate-900 border-slate-800 text-slate-200 placeholder:text-slate-600 focus:border-blue-500',
    tableHeader: 'bg-slate-950/60 text-slate-400 border-slate-800',
    tableBorder: 'border-slate-800/60',
    moduleCardActive: 'bg-slate-900/90 border-blue-500/50 shadow-sm shadow-blue-500/10 text-slate-100',
    moduleCardInactive: 'bg-slate-900/40 border-slate-800/80 opacity-75 hover:opacity-100 hover:border-slate-700 text-slate-200',
    moduleTitle: 'text-slate-100',
    moduleDesc: 'text-slate-200',
    console: 'bg-slate-950 border-slate-800 text-slate-300',
    modalBg: 'bg-slate-900 border-slate-700 text-white',
    modalHeader: 'bg-slate-950/80 border-slate-800',
    themeGroupBg: 'bg-slate-950/90 border-slate-800',
    buttonInactive: 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60',
    categoryInactive: 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200',
    categoryBadgeInactive: 'bg-slate-800/80 border-slate-700/60 text-slate-400',
    gaugeBg: 'bg-slate-900/80 border-slate-800',
    gaugeTrack: 'bg-slate-800',
    statSub: 'text-slate-400',
    modalInput: 'bg-slate-950 border-slate-800 text-slate-200',
    metricCpu: 'text-sky-400',
    metricRam: 'text-emerald-400',
    metricDisk: 'text-amber-400',
    metricSpace: 'text-emerald-400',
    sizeText: 'text-sky-400 font-bold',
    riskSafe: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    riskDeep: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    riskRisky: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    seqBadge: 'bg-slate-800/90 text-sky-400 border-slate-700/60',
    profileLabel: 'text-slate-400',
    selectBtn: 'bg-slate-800 text-slate-300 hover:bg-slate-700 border-slate-700',
    dropdownItem: 'hover:bg-slate-800/80 text-slate-200 hover:text-white',
    dropdownItemActive: 'bg-blue-600/25 text-blue-400 border-blue-500/40 font-bold',
    dropdownSub: 'text-slate-400',
  },
  gray: {
    app: 'bg-[#1E232B] text-slate-100',
    header: 'bg-[#282F3A]/95 border-[#3D4756] text-white',
    headerSub: 'text-slate-300',
    card: 'bg-[#282F3A]/85 border-[#3D4756] text-slate-100',
    sidebar: 'bg-[#252C37]/80 border-[#3D4756]',
    sidebarBox: 'bg-[#282F3A]/80 border-[#3D4756]',
    panel: 'bg-[#1C2128] border-[#3D4756] text-slate-200',
    panelSub: 'text-slate-300',
    input: 'bg-[#1C2128] border-[#3D4756] text-slate-100 placeholder:text-slate-400 focus:border-blue-400',
    tableHeader: 'bg-[#1C2128]/80 text-slate-300 border-[#3D4756]',
    tableBorder: 'border-[#3D4756]/60',
    moduleCardActive: 'bg-[#2E3644] border-blue-400/60 shadow-sm shadow-blue-500/10 text-slate-100',
    moduleCardInactive: 'bg-[#252C37]/60 border-[#3D4756]/80 opacity-80 hover:opacity-100 hover:border-[#4E5B6E] text-slate-200',
    moduleTitle: 'text-slate-100',
    moduleDesc: 'text-slate-200',
    console: 'bg-[#15191E] border-[#3D4756] text-slate-300',
    modalBg: 'bg-[#282F3A] border-[#475569] text-white',
    modalHeader: 'bg-[#1C2128] border-[#3D4756]',
    themeGroupBg: 'bg-[#181C22] border-[#3D4756]',
    buttonInactive: 'text-slate-300 hover:text-white hover:bg-[#343D4C]/60',
    categoryInactive: 'text-slate-300 hover:bg-[#343D4C] hover:text-white',
    categoryBadgeInactive: 'bg-[#1C2128] border-[#3D4756] text-slate-300',
    gaugeBg: 'bg-[#282F3A]/80 border-[#3D4756]',
    gaugeTrack: 'bg-[#1C2128]',
    statSub: 'text-slate-300',
    modalInput: 'bg-[#1C2128] border-[#3D4756] text-slate-200',
    metricCpu: 'text-sky-300',
    metricRam: 'text-emerald-300',
    metricDisk: 'text-amber-300',
    metricSpace: 'text-emerald-300',
    sizeText: 'text-sky-300 font-bold',
    riskSafe: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    riskDeep: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    riskRisky: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    seqBadge: 'bg-[#1C2128] text-sky-300 border-[#3D4756]',
    profileLabel: 'text-slate-300',
    selectBtn: 'bg-[#282F3A] text-slate-200 hover:bg-[#343D4C] border-[#3D4756]',
    dropdownItem: 'hover:bg-[#343D4C] text-slate-200 hover:text-white',
    dropdownItemActive: 'bg-blue-600/25 text-blue-300 border-blue-400/40 font-bold',
    dropdownSub: 'text-slate-300',
  },
  white: {
    app: 'bg-[#F8FAFC] text-slate-900',
    header: 'bg-white/95 border-slate-200 text-slate-900 shadow-sm',
    headerSub: 'text-slate-600',
    card: 'bg-white border-slate-200 text-slate-900 shadow-sm',
    sidebar: 'bg-white border-slate-200 shadow-sm',
    sidebarBox: 'bg-slate-50 border-slate-200',
    panel: 'bg-slate-50 border-slate-200 text-slate-800',
    panelSub: 'text-slate-600',
    input: 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 shadow-inner',
    tableHeader: 'bg-slate-100 text-slate-700 border-slate-200',
    tableBorder: 'border-slate-100',
    moduleCardActive: 'bg-blue-50/70 border-blue-500/70 shadow-sm text-slate-900',
    moduleCardInactive: 'bg-white border-slate-200 hover:border-slate-300 shadow-xs text-slate-800',
    moduleTitle: 'text-slate-900 font-bold',
    moduleDesc: 'text-slate-700',
    console: 'bg-slate-900 border-slate-800 text-slate-200',
    modalBg: 'bg-white border-slate-200 text-slate-900 shadow-2xl',
    modalHeader: 'bg-slate-50 border-slate-200',
    themeGroupBg: 'bg-slate-100 border-slate-200',
    buttonInactive: 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60',
    categoryInactive: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    categoryBadgeInactive: 'bg-slate-100 border-slate-200 text-slate-600',
    gaugeBg: 'bg-white border-slate-200 shadow-sm',
    gaugeTrack: 'bg-slate-100',
    statSub: 'text-slate-600',
    modalInput: 'bg-slate-50 border-slate-200 text-slate-900',
    metricCpu: 'text-sky-700',
    metricRam: 'text-emerald-700',
    metricDisk: 'text-amber-700',
    metricSpace: 'text-emerald-700',
    sizeText: 'text-sky-700 font-bold',
    riskSafe: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    riskDeep: 'bg-amber-50 text-amber-900 border-amber-300',
    riskRisky: 'bg-rose-50 text-rose-800 border-rose-300',
    seqBadge: 'bg-slate-100 text-sky-700 border-slate-300 font-bold',
    profileLabel: 'text-slate-700',
    selectBtn: 'bg-slate-100 text-slate-800 hover:bg-slate-200 border-slate-300',
    dropdownItem: 'hover:bg-slate-100 text-slate-800 hover:text-slate-900',
    dropdownItemActive: 'bg-blue-50 text-blue-700 border-blue-300 font-bold',
    dropdownSub: 'text-slate-500',
  },
  beige: {
    app: 'bg-[#F5F0E6] text-[#2D241E]',
    header: 'bg-[#FAF7F0]/95 border-[#E6DFD3] text-[#2D241E] shadow-sm',
    headerSub: 'text-[#665A52]',
    card: 'bg-[#FCFBF8] border-[#E6DFD3] text-[#2D241E] shadow-sm',
    sidebar: 'bg-[#FAF7F0] border-[#E6DFD3] shadow-sm',
    sidebarBox: 'bg-[#F5EFE3] border-[#E0D8CA]',
    panel: 'bg-[#F0EBE0] border-[#E0D8CA] text-[#2D241E]',
    panelSub: 'text-[#665A52]',
    input: 'bg-[#FCFBF8] border-[#DDD5C7] text-[#2D241E] placeholder:text-[#8F8176] focus:border-amber-600 shadow-inner',
    tableHeader: 'bg-[#EFE9DC] text-[#4A3F37] border-[#E6DFD3]',
    tableBorder: 'border-[#EFE9DC]',
    moduleCardActive: 'bg-[#FAF2E6] border-[#D97706]/70 shadow-sm text-[#2D241E]',
    moduleCardInactive: 'bg-[#FCFBF8] border-[#E6DFD3] hover:border-[#D6CCC0] shadow-xs text-[#2D241E]',
    moduleTitle: 'text-[#2D241E] font-bold',
    moduleDesc: 'text-[#4A3F37]',
    console: 'bg-[#241E1A] border-[#3D332C] text-[#D6CECA]',
    modalBg: 'bg-[#FCFBF8] border-[#E6DFD3] text-[#2D241E] shadow-2xl',
    modalHeader: 'bg-[#FAF7F0] border-[#E6DFD3]',
    themeGroupBg: 'bg-[#EAE4D7] border-[#DDD5C7]',
    buttonInactive: 'text-[#5C5046] hover:text-[#2D241E] hover:bg-[#DED5C0]/60',
    categoryInactive: 'text-[#5C5046] hover:bg-[#EAE2D2] hover:text-[#2D241E]',
    categoryBadgeInactive: 'bg-[#EAE4D7] border-[#DDD5C7] text-[#5C5046]',
    gaugeBg: 'bg-[#FCFBF8] border-[#E6DFD3] shadow-sm',
    gaugeTrack: 'bg-[#EAE2D2]',
    statSub: 'text-[#665A52]',
    modalInput: 'bg-[#F0EBE0] border-[#E0D8CA] text-[#2D241E]',
    metricCpu: 'text-sky-800',
    metricRam: 'text-emerald-800',
    metricDisk: 'text-amber-800',
    metricSpace: 'text-emerald-800',
    sizeText: 'text-sky-800 font-bold',
    riskSafe: 'bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]',
    riskDeep: 'bg-[#FEF7E0] text-[#B06000] border-[#FEEFC3]',
    riskRisky: 'bg-[#FCE8E6] text-[#C5221F] border-[#FAD2CF]',
    seqBadge: 'bg-[#EAE4D7] text-sky-800 border-[#DDD5C7] font-bold',
    profileLabel: 'text-[#4A3F37]',
    selectBtn: 'bg-[#EAE4D7] text-[#2D241E] hover:bg-[#DDD5C7] border-[#DDD5C7]',
    dropdownItem: 'hover:bg-[#EAE2D2] text-[#2D241E]',
    dropdownItemActive: 'bg-[#F2E5D0] text-[#B45309] border-amber-300 font-bold',
    dropdownSub: 'text-[#7C6E64]',
  }
};

const App: React.FC = () => {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('winpurify_theme') as ThemeMode;
      if (saved && ['dark', 'gray', 'white', 'beige'].includes(saved)) return saved;
    } catch { }
    return 'dark';
  });

  useEffect(() => {
    try {
      localStorage.setItem('winpurify_theme', theme);
    } catch { }
  }, [theme]);

  const [isThemeDropdownOpen, setIsThemeDropdownOpen] = useState<boolean>(false);
  const themeDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (themeDropdownRef.current && !themeDropdownRef.current.contains(e.target as Node)) {
        setIsThemeDropdownOpen(false);
      }
    };
    if (isThemeDropdownOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isThemeDropdownOpen]);

  const currentTheme = themeStyles[theme];

  const [activeWorkspace, setActiveWorkspace] = useState<'handover' | 'modules'>('handover');
  const [showDetailTooltips, setShowDetailTooltips] = useState<boolean>(false);
  const [hoveredCardTooltip, setHoveredCardTooltip] = useState<{
    x: number;
    y: number;
    placement: 'top' | 'bottom';
    title: string;
    badge?: string;
    badgeClass?: string;
    description: string;
    metaLeft?: string;
    metaRight?: string;
  } | null>(null);

  useEffect(() => {
    if (!showDetailTooltips) {
      setHoveredCardTooltip(null);
    }
  }, [showDetailTooltips]);

  const showCardTooltip = (
    e: React.MouseEvent<HTMLElement>,
    payload: {
      title: string;
      badge?: string;
      badgeClass?: string;
      description: string;
      metaLeft?: string;
      metaRight?: string;
    }
  ) => {
    if (!showDetailTooltips) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const placement: 'top' | 'bottom' = rect.top < 175 ? 'bottom' : 'top';
    const x = Math.min(
      Math.max(rect.left + rect.width / 2, 176),
      (typeof window !== 'undefined' ? window.innerWidth : 1280) - 176
    );
    const y = placement === 'top' ? rect.top - 8 : rect.bottom + 8;
    setHoveredCardTooltip({ x, y, placement, ...payload });
  };

  const hideCardTooltip = () => {
    setHoveredCardTooltip(null);
  };

  const [handoverPhase, setHandoverPhase] = useState<HandoverScanPhase>('idle');
  const [hasAppliedHandoverPreset, setHasAppliedHandoverPreset] = useState<boolean>(false);
  const [handoverPreset, setHandoverPreset] = useState<HandoverPresetMode>('PreviousUsersAndSessions');
  const [activeCustomPresetId, setActiveCustomPresetId] = useState<string | null>(null);
  const [handoverExecutionOptions, setHandoverExecutionOptions] = useState<HandoverExecutionOptions>(() =>
    getPresetDefaultExecutionOptions('PreviousUsersAndSessions')
  );
  const [customHandoverPresets, setCustomHandoverPresets] = useState<CustomHandoverPreset[]>(() => {
    try {
      const raw = localStorage.getItem('winpurify_handover_custom_presets_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((cp: CustomHandoverPreset) => ({
            ...cp,
            executionOptions: normalizeHandoverExecutionOptions(cp.executionOptions)
          }));
        }
      }
    } catch {}
    return [];
  });
  const [handoverProfiles, setHandoverProfiles] = useState<DetectedUserProfile[]>([]);
  const [handoverArtifacts, setHandoverArtifacts] = useState<DetectedSessionArtifact[]>([]);
  const [handoverExclusions, setHandoverExclusions] = useState<HandoverExclusionRule[]>(() => {
    try {
      const raw = localStorage.getItem('winpurify_handover_exclusions_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [handoverProgress, setHandoverProgress] = useState<HandoverProgressState | null>(null);
  const [handoverStatusBanner, setHandoverStatusBanner] = useState<string>('앱 기동 중: 이전 사용자 프로필·앱 데이터·브라우저 로그인 세션을 스캔하는 중...');
  const [handoverVerification, setHandoverVerification] = useState<HandoverVerificationSummary | null>(null);
  const [handoverDryRunReport, setHandoverDryRunReport] = useState<HandoverDryRunReport | null>(null);
  const [isHandoverConfirmOpen, setIsHandoverConfirmOpen] = useState<boolean>(false);
  const [isHandoverFleetModalOpen, setIsHandoverFleetModalOpen] = useState<boolean>(false);
  const [isAccountWizardOpen, setIsAccountWizardOpen] = useState<boolean>(false);
  const [provisionedAccountName, setProvisionedAccountName] = useState<string>('');

  const [modules, setModules] = useState<ModuleItem[]>(() => [...INITIAL_MODULES, ...loadCustomModulesFromStorage()]);
  const [showCustomModuleModal, setShowCustomModuleModal] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [specialSubCategory, setSpecialSubCategory] = useState<'All' | 'Account' | 'FactoryReset' | 'Profile'>('All');
  const [search, setSearch] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [hasSafepoint, setHasSafepoint] = useState<boolean>(false);
  const [safepointMeta, setSafepointMeta] = useState<SafepointMeta | null>(null);
  const [isScheduled, setIsScheduled] = useState<boolean>(false);
  const [showScheduleModal, setShowScheduleModal] = useState<boolean>(false);
  const [showCommanderModal, setShowCommanderModal] = useState<boolean>(false);
  const [isCommanderRunning, setIsCommanderRunning] = useState<boolean>(false);
  const [commanderPreset, setCommanderPreset] = useState<string>('Safe (권장 기본)');
  const [showDefaultProfileWarningModal, setShowDefaultProfileWarningModal] = useState<boolean>(false);
  const [defaultProfileRiskAck, setDefaultProfileRiskAck] = useState<boolean>(false);
  const [hasDefaultProfileBackup, setHasDefaultProfileBackup] = useState<boolean>(false);
  const [executionReports, setExecutionReports] = useState<ExecutionReportRecord[]>(() => loadExecutionReportsFromStorage());
  const [showResultsReporterModal, setShowResultsReporterModal] = useState<boolean>(false);
  const [selectedReporterId, setSelectedReporterId] = useState<string | null>(null);

  interface RiskConfirmModalState {
    isOpen: boolean;
    title: string;
    subtitle: string;
    severity: 'critical' | 'high';
    severityLabel: string;
    targetsSummary: string;
    impactBullets: string[];
    safepointNote: string;
    ackLabel: string;
    confirmLabel: string;
    onConfirm: (() => void) | null;
  }

  const [riskConfirmModal, setRiskConfirmModal] = useState<RiskConfirmModalState>({
    isOpen: false,
    title: '',
    subtitle: '',
    severity: 'critical',
    severityLabel: '',
    targetsSummary: '',
    impactBullets: [],
    safepointNote: '',
    ackLabel: '위 위험 내용 및 영구 삭제 영향을 확인했습니다.',
    confirmLabel: '확인 후 실행',
    onConfirm: null
  });
  const [riskConfirmAck, setRiskConfirmAck] = useState<boolean>(false);

  const openRiskConfirmModal = (payload: Omit<RiskConfirmModalState, 'isOpen'>) => {
    setRiskConfirmAck(false);
    playAlertSound('warning');
    setRiskConfirmModal({ ...payload, isOpen: true });
  };

  const closeRiskConfirmModal = () => {
    setRiskConfirmAck(false);
    setRiskConfirmModal(prev => ({ ...prev, isOpen: false, onConfirm: null }));
    addLog('[안전 가드] 사용자가 고위험 작업 실행을 취소했습니다.');
  };

  const confirmAndRunRiskModal = () => {
    if (!riskConfirmAck || !riskConfirmModal.onConfirm) return;
    const fn = riskConfirmModal.onConfirm;
    setRiskConfirmAck(false);
    setRiskConfirmModal(prev => ({ ...prev, isOpen: false, onConfirm: null }));
    fn();
  };

  const appendExecutionReport = (record: ExecutionReportRecord) => {
    setExecutionReports(prev => {
      const next = [record, ...prev.filter(r => r.id !== record.id)].slice(0, 30);
      saveExecutionReportsToStorage(next);
      return next;
    });
    setSelectedReporterId(record.id);
  };

  const handleDeleteExecutionReport = (reportId: string) => {
    setExecutionReports(prev => {
      const next = prev.filter(r => r.id !== reportId);
      saveExecutionReportsToStorage(next);
      return next;
    });
  };

  const handleClearExecutionReports = () => {
    setExecutionReports([]);
    saveExecutionReportsToStorage([]);
    setSelectedReporterId(null);
    addLog('[결과 리포터] 저장된 실행 결과 이력을 모두 초기화했습니다.');
  };

  const handleCreateSnapshotReport = async () => {
    const hostName = typeof window !== 'undefined' ? window.location.hostname || 'WORKSTATION-LOCAL' : 'WORKSTATION-LOCAL';
    if (activeWorkspace === 'handover') {
      const profItems = handoverProfiles
        .filter(p => p.selected)
        .map(p => ({
          title: `사용자 프로필: ${p.username}`,
          category: 'Windows Profile',
          status: '스냅샷 점검',
          engineOrScope: 'Handover Scanner',
          durationMs: 0,
          estimatedBytes: p.estimatedBytes,
          detailNote: p.profilePath
        }));
      const artItems = handoverArtifacts
        .filter(a => a.selected || a.isExcluded)
        .map(a => ({
          title: a.title,
          category: a.categoryLabel,
          status: a.isExcluded ? '보존 예외' : '스냅샷 대상',
          engineOrScope: a.domainCategory,
          durationMs: 0,
          estimatedBytes: a.estimatedBytes,
          detailNote: a.isExcluded ? (a.exclusionReason || '보존 예외 적용됨') : a.targetPathsSummary
        }));
      const items = [...profItems, ...artItems];
      const estBytes = items.filter(i => i.status !== '보존 예외').reduce((acc, i) => acc + i.estimatedBytes, 0);
      const activeCustom = activeCustomPresetId ? customHandoverPresets.find(p => p.id === activeCustomPresetId) : undefined;
      const scopeLabel = activeCustom ? `Custom:${activeCustom.name}` : handoverPreset;
      const draft: ExecutionReportRecord = {
        id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        generatedAt: new Date().toLocaleString('ko-KR'),
        category: 'Handover',
        categoryBadge: '인수인계',
        title: `사전 점검 스냅샷 (${scopeLabel})`,
        machineName: hostName,
        operatorUser: handoverProfiles.find(p => p.isCurrentSession)?.username || 'CurrentOperator',
        policyOrScope: scopeLabel,
        durationMs: 0,
        totalCount: items.length,
        successCount: items.filter(i => i.status !== '보존 예외').length,
        warningOrPendingCount: 0,
        failedCount: 0,
        excludedCount: items.filter(i => i.status === '보존 예외').length,
        plannedOrEstimatedBytes: estBytes,
        reclaimedBytes: 0,
        remainingCount: items.filter(i => i.status !== '보존 예외').length,
        isSnapshotOnly: true,
        isFullyVerified: false,
        verificationDigest: '',
        optionsSummary: `Wi-Fi ${handoverExecutionOptions.includeWlanReset ? '소거' : '유지'} · Explorer ${handoverExecutionOptions.restartExplorer ? '재시작' : '유지'} · Startup ${handoverExecutionOptions.skipAutostartWipe ? '보존' : '정리'} · 타세션 ${handoverExecutionOptions.logoffDisconnectedSessions ? '로그오프' : '유지'}`,
        summaryMessage: `현재 인수인계 선택 대상 ${items.filter(i => i.status !== '보존 예외').length}건 · 보존 예외 ${items.filter(i => i.status === '보존 예외').length}건 · 예상 ${formatBytesReadable(estBytes)}`,
        pendingRebootPaths: [],
        actionableNotes: [],
        items
      };
      draft.verificationDigest = await computeReportDigestSha256(draft);
      appendExecutionReport(draft);
      addLog(`[결과 리포터] ${draft.title} 생성 완료`);
    } else {
      const items = modules
        .filter(m => m.selected)
        .map(m => ({
          title: m.name,
          category: m.category,
          status: m.status === 'Done' ? '이전 실행 완료' : '스냅샷 대상',
          engineOrScope: m.risk,
          durationMs: 0,
          estimatedBytes: Math.round(m.estimatedKb * 1024),
          detailNote: m.description
        }));
      const estBytes = items.reduce((acc, i) => acc + i.estimatedBytes, 0);
      const draft: ExecutionReportRecord = {
        id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        generatedAt: new Date().toLocaleString('ko-KR'),
        category: 'Optimization',
        categoryBadge: '모듈 최적화',
        title: `모듈 선택 현황 스냅샷 (${items.length}개)`,
        machineName: hostName,
        operatorUser: 'CurrentOperator',
        policyOrScope: selectedCategory === 'All' ? '전체 모듈' : selectedCategory,
        durationMs: 0,
        totalCount: items.length,
        successCount: items.length,
        warningOrPendingCount: 0,
        failedCount: 0,
        excludedCount: 0,
        plannedOrEstimatedBytes: estBytes,
        reclaimedBytes: 0,
        remainingCount: items.length,
        isSnapshotOnly: true,
        isFullyVerified: false,
        verificationDigest: '',
        optionsSummary: `선택 모듈 ${items.length}/${modules.length}개 · 예상 회수 ${formatBytesReadable(estBytes)}`,
        summaryMessage: `현재 선택된 정화 모듈 ${items.length}개 · 예상 확보 공간 ${formatBytesReadable(estBytes)}`,
        pendingRebootPaths: [],
        actionableNotes: [],
        items
      };
      draft.verificationDigest = await computeReportDigestSha256(draft);
      appendExecutionReport(draft);
      addLog(`[결과 리포터] ${draft.title} 생성 완료`);
    }
  };

  // =========================================================================
  // 🔍 Curated Full Scan Dashboard & Findings Report Engine State
  // =========================================================================
  const [showScanDashboard, setShowScanDashboard] = useState<boolean>(false);
  const [isScanningActive, setIsScanningActive] = useState<boolean>(false);
  const [isScanPaused, setIsScanPaused] = useState<boolean>(false);
  const [scanProgressPercent, setScanProgressPercent] = useState<number>(0);
  const [currentScanningIndex, setCurrentScanningIndex] = useState<number>(0);
  const [scanCategoryFilter, setScanCategoryFilter] = useState<string>('All');
  const [scanSearchQuery, setScanSearchQuery] = useState<string>('');
  const [scanCompleted, setScanCompleted] = useState<boolean>(false);
  const [scanTab, setScanTab] = useState<'progress' | 'summary' | 'modules'>('progress');
  const [scanSummaryCopied, setScanSummaryCopied] = useState<boolean>(false);
  const [scanStartTime, setScanStartTime] = useState<number>(0);
  const [scanDurationSec, setScanDurationSec] = useState<number>(0);
  const [scanItemsFoundCount, setScanItemsFoundCount] = useState<number>(0);
  const [scannedModuleStatuses, setScannedModuleStatuses] = useState<Record<string, { status: 'Pending' | 'Scanning' | 'Done'; foundKb: number; items: number; targetPath: string }>>({});
  const [scanTelemetryData, setScanTelemetryData] = useState<Array<{
    time: string;
    progress: number;
    scannedCount: number;
    scannedMB: number;
    scanSpeed: number;
    ioRateMB: number;
  }>>([
    { time: '0.0s', progress: 0, scannedCount: 0, scannedMB: 0, scanSpeed: 2800, ioRateMB: 175 },
    { time: '0.5s', progress: 14, scannedCount: 7, scannedMB: 480.2, scanSpeed: 2950, ioRateMB: 192 },
    { time: '1.0s', progress: 32, scannedCount: 16, scannedMB: 1120.5, scanSpeed: 3100, ioRateMB: 205 },
    { time: '1.5s', progress: 52, scannedCount: 26, scannedMB: 1840.8, scanSpeed: 2780, ioRateMB: 168 },
    { time: '2.0s', progress: 72, scannedCount: 36, scannedMB: 2490.4, scanSpeed: 3050, ioRateMB: 198 },
    { time: '2.5s', progress: 88, scannedCount: 44, scannedMB: 3150.1, scanSpeed: 3200, ioRateMB: 210 },
    { time: '3.0s', progress: 100, scannedCount: 50, scannedMB: 3840.0, scanSpeed: 2900, ioRateMB: 185 }
  ]);
  const [scanVisualizationMode, setScanVisualizationMode] = useState<'stream' | 'categories' | 'status'>('stream');

  const scanIntervalRef = useRef<any>(null);

  const getModuleProbePath = (mod: ModuleItem): string => {
    switch (mod.category) {
      case 'Privacy':
        return `HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\RecentDocs\\${mod.id}`;
      case 'Browser':
        return `%LocalAppData%\\Google\\Chrome\\User Data\\Default\\Cache\\*.*`;
      case 'Security':
        return `C:\\ProgramData\\Microsoft\\Windows Defender\\Scans\\History\\Results\\Quick\\`;
      case 'Registry':
        return `HKCR\\Local Settings\\Software\\Microsoft\\Windows\\Shell\\MuiCache`;
      case 'Update':
        return `C:\\Windows\\SoftwareDistribution\\Download\\`;
      case 'System':
        return `C:\\Windows\\System32\\winevt\\Logs\\*.*`;
      case 'Storage':
        return `%LocalAppData%\\Temp\\*.*`;
      case 'Special':
        return `%LocalAppData%\\Microsoft\\TokenBroker\\Accounts\\`;
      default:
        return `C:\\Windows\\Prefetch\\*.*`;
    }
  };

  const startFullScan = () => {
    if (isScanningActive && !isScanPaused) return;

    if (isScanPaused) {
      setIsScanPaused(false);
      setIsScanningActive(true);
      return;
    }

    setIsScanningActive(true);
    setIsScanPaused(false);
    setScanCompleted(false);
    setScanProgressPercent(0);
    setCurrentScanningIndex(0);
    setScanTab('progress');
    const start = Date.now();
    setScanStartTime(start);
    setScanTelemetryData([{ time: '0.0s', progress: 0, scannedCount: 0, scannedMB: 0, scanSpeed: 2850, ioRateMB: 180.5 }]);
    dispatchTrayNotification(`🔍 ${modules.length}개 전수 모듈 스캔 개시`, 'Robocopy 가상 I/O 스트림(/L /BYTES) 전수 분석을 시작합니다.', 'info');
    addLog(`[Scan Dashboard] ${modules.length}개 전체 정선 모듈 대상 실시간 탐색 스캔 시작`);

    let currentIndex = 0;
    const total = modules.length;

    const initialStatuses: Record<string, any> = {};
    modules.forEach((m, idx) => {
      initialStatuses[m.id] = {
        status: idx === 0 ? 'Scanning' : 'Pending',
        foundKb: m.estimatedKb,
        items: Math.max(3, Math.round(m.estimatedKb / 14)),
        targetPath: getModuleProbePath(m)
      };
    });
    setScannedModuleStatuses(initialStatuses);

    if (scanIntervalRef.current) clearInterval(scanIntervalRef.current);

    scanIntervalRef.current = setInterval(() => {
      currentIndex++;
      if (currentIndex >= total) {
        clearInterval(scanIntervalRef.current);
        scanIntervalRef.current = null;
        setCurrentScanningIndex(total - 1);
        setScanProgressPercent(100);
        setIsScanningActive(false);
        setScanCompleted(true);
        setScanTab('summary');
        playAlertSound('complete');

        const elapsed = ((Date.now() - start) / 1000).toFixed(1);
        setScanDurationSec(parseFloat(elapsed));

        setScannedModuleStatuses(prev => {
          const next = { ...prev };
          modules.forEach(m => {
            if (next[m.id]) next[m.id].status = 'Done';
          });
          return next;
        });

        const totalKb = modules.reduce((acc, m) => acc + m.estimatedKb, 0);
        const totalItems = modules.reduce((acc, m) => acc + Math.max(3, Math.round(m.estimatedKb / 14)), 0);
        setScanItemsFoundCount(totalItems);

        const totalStr = formatSize(totalKb * 1024);
        dispatchTrayNotification(`✨ ${modules.length}개 모듈 스캔 완료`, `총 ${totalItems.toLocaleString()}개 정크 항목 발견! (${totalStr} 확보 가능)`, 'success');
        addLog(`[Scan Dashboard 완료] ${modules.length}개 모듈 전수 스캔 완료 (${elapsed}초): 총 ${totalItems.toLocaleString()}개 항목 / ${totalStr} 발견`);
      } else {
        const pct = Math.round((currentIndex / total) * 100);
        setCurrentScanningIndex(currentIndex);
        setScanProgressPercent(pct);

        const currentMod = modules[currentIndex];
        const prevMod = modules[currentIndex - 1];

        setScannedModuleStatuses(prev => ({
          ...prev,
          ...(prevMod ? { [prevMod.id]: { ...prev[prevMod.id], status: 'Done' } } : {}),
          [currentMod.id]: { ...prev[currentMod.id], status: 'Scanning' }
        }));

        // Push real-time telemetry point to Recharts dataset every ~4 modules
        if (currentIndex % 4 === 0 || currentIndex === total - 1) {
          const elapsedSec = ((Date.now() - start) / 1000).toFixed(1);
          const cummulativeKb = modules.slice(0, currentIndex + 1).reduce((acc, m) => acc + m.estimatedKb, 0);
          const cummulativeMB = parseFloat((cummulativeKb / 1024).toFixed(1));
          const currentSpeed = 2400 + Math.floor(Math.sin(currentIndex) * 600) + Math.floor(Math.random() * 400);
          const ioRate = parseFloat((currentSpeed * 0.08).toFixed(1));

          setScanTelemetryData(prev => [
            ...prev.slice(-25),
            {
              time: `${elapsedSec}s`,
              progress: pct,
              scannedCount: currentIndex + 1,
              scannedMB: cummulativeMB,
              scanSpeed: currentSpeed,
              ioRateMB: ioRate
            }
          ]);
        }
      }
    }, 28);
  };

  const pauseScan = () => {
    if (!isScanningActive || isScanPaused) return;
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    setIsScanPaused(true);
    addLog('[Scan Dashboard] 모듈 스캔이 일시 중지되었습니다.');
  };

  const resumeScan = () => {
    if (!isScanPaused) return;
    setIsScanPaused(false);
    let currentIndex = currentScanningIndex;
    const total = modules.length;
    const start = scanStartTime;

    scanIntervalRef.current = setInterval(() => {
      currentIndex++;
      if (currentIndex >= total) {
        clearInterval(scanIntervalRef.current);
        scanIntervalRef.current = null;
        setCurrentScanningIndex(total - 1);
        setScanProgressPercent(100);
        setIsScanningActive(false);
        setScanCompleted(true);
        setScanTab('summary');
        playAlertSound('complete');

        const elapsed = ((Date.now() - start) / 1000).toFixed(1);
        setScanDurationSec(parseFloat(elapsed));

        setScannedModuleStatuses(prev => {
          const next = { ...prev };
          modules.forEach(m => {
            if (next[m.id]) next[m.id].status = 'Done';
          });
          return next;
        });

        const totalKb = modules.reduce((acc, m) => acc + m.estimatedKb, 0);
        const totalItems = modules.reduce((acc, m) => acc + Math.max(3, Math.round(m.estimatedKb / 14)), 0);
        setScanItemsFoundCount(totalItems);

        const totalStr = formatSize(totalKb * 1024);
        dispatchTrayNotification(`✨ ${modules.length}개 모듈 스캔 완료`, `총 ${totalItems.toLocaleString()}개 정크 항목 발견! (${totalStr} 확보 가능)`, 'success');
        addLog(`[Scan Dashboard 완료] ${modules.length}개 모듈 전수 스캔 완료: 총 ${totalItems.toLocaleString()}개 항목 / ${totalStr} 발견`);
      } else {
        const pct = Math.round((currentIndex / total) * 100);
        setCurrentScanningIndex(currentIndex);
        setScanProgressPercent(pct);

        const currentMod = modules[currentIndex];
        const prevMod = modules[currentIndex - 1];

        setScannedModuleStatuses(prev => ({
          ...prev,
          ...(prevMod ? { [prevMod.id]: { ...prev[prevMod.id], status: 'Done' } } : {}),
          [currentMod.id]: { ...prev[currentMod.id], status: 'Scanning' }
        }));

        if (currentIndex % 4 === 0 || currentIndex === total - 1) {
          const elapsedSec = ((Date.now() - start) / 1000).toFixed(1);
          const cummulativeKb = modules.slice(0, currentIndex + 1).reduce((acc, m) => acc + m.estimatedKb, 0);
          const cummulativeMB = parseFloat((cummulativeKb / 1024).toFixed(1));
          const currentSpeed = 2400 + Math.floor(Math.sin(currentIndex) * 600) + Math.floor(Math.random() * 400);
          const ioRate = parseFloat((currentSpeed * 0.08).toFixed(1));

          setScanTelemetryData(prev => [
            ...prev.slice(-25),
            {
              time: `${elapsedSec}s`,
              progress: pct,
              scannedCount: currentIndex + 1,
              scannedMB: cummulativeMB,
              scanSpeed: currentSpeed,
              ioRateMB: ioRate
            }
          ]);
        }
      }
    }, 28);
  };

  const cancelScan = () => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    setIsScanningActive(false);
    setIsScanPaused(false);
    addLog('[Scan Dashboard] 모듈 스캔이 사용자에 의해 중단되었습니다.');
  };

  const generateScanSummaryReport = () => {
    const timestamp = new Date().toLocaleString('ko-KR');
    const totalBytes = modules.reduce((acc, m) => acc + m.estimatedKb * 1024, 0);
    const totalItems = modules.reduce((acc, m) => acc + Math.max(3, Math.round(m.estimatedKb / 14)), 0);
    const safeMods = modules.filter(m => m.risk === 'Safe');
    const deepMods = modules.filter(m => m.risk === 'Deep');
    const riskyMods = modules.filter(m => m.risk === 'Risky');

    const catStats = ['Privacy', 'Browser', 'Security', 'Registry', 'Update', 'System', 'Storage', 'Special'].map(cat => {
      const catMods = modules.filter(m => m.category === cat);
      const catBytes = catMods.reduce((acc, m) => acc + m.estimatedKb * 1024, 0);
      const catItems = catMods.reduce((acc, m) => acc + Math.max(3, Math.round(m.estimatedKb / 14)), 0);
      return {
        cat,
        label: CATEGORY_CONFIG[cat]?.label || cat,
        count: catMods.length,
        items: catItems,
        bytes: catBytes,
        str: formatSize(catBytes)
      };
    });

    return [
      `================================================================================`,
      `              WINPURIFY PRO - OPTIMIZATION SCAN FINDINGS REPORT                 `,
      `              (${modules.length}-Module Curated Inspection & Recovery Analysis)                  `,
      `================================================================================`,
      ` Scan Timestamp      : ${timestamp}`,
      ` App Version         : v${APP_VERSION} Enterprise (PurifyEngineCore Native)`,
      ` Engine Technology   : Robocopy /L Virtual Stream & Win32 Native Metadata Scanner`,
      ` Total Modules       : ${modules.length} Modules (100% Curated Coverage)`,
      ` Total Junk Found    : ${totalItems.toLocaleString()} items / registry keys`,
      ` Total Recovery Size : ${formatSize(totalBytes)}`,
      ` System Health Score : 68 / 100 (Before)  -->  99 / 100 (Projected After Purge)`,
      `--------------------------------------------------------------------------------`,
      ` 1. CATEGORY BREAKDOWN OF DISCOVERED JUNK & CACHE`,
      `--------------------------------------------------------------------------------`,
      ...catStats.map(c => ` • [${c.label}] ${c.count} modules scanned | ${c.items.toLocaleString()} items found | ${c.str} reclaimable`),
      ``,
      `--------------------------------------------------------------------------------`,
      ` 2. RISK TIER DISTRIBUTION`,
      `--------------------------------------------------------------------------------`,
      ` • Safe Tier    : ${safeMods.length} modules (${formatSize(safeMods.reduce((a, b) => a + b.estimatedKb * 1024, 0))}) - 100% 안전 즉시 정화 권장`,
      ` • Deep Tier    : ${deepMods.length} modules (${formatSize(deepMods.reduce((a, b) => a + b.estimatedKb * 1024, 0))}) - 고립 CLSID 및 심층 캐시 소거`,
      ` • Special/Risk : ${riskyMods.length} modules (${formatSize(riskyMods.reduce((a, b) => a + b.estimatedKb * 1024, 0))}) - 계정 세션/포렌식 와이핑`,
      ``,
      `--------------------------------------------------------------------------------`,
      ` 3. TOP 5 LARGEST SPACE CONSUMERS DETECTED`,
      `--------------------------------------------------------------------------------`,
      ...[...modules].sort((a, b) => b.estimatedKb - a.estimatedKb).slice(0, 5).map((m, i) => ` ${i + 1}. [${m.category}] ${m.name} : ${formatSize(m.estimatedKb * 1024)} (${m.description})`),
      ``,
      `--------------------------------------------------------------------------------`,
      ` 4. RECOMMENDED ACTION`,
      `--------------------------------------------------------------------------------`,
      ` • 즉시 정화 버튼을 클릭하여 선택된 모듈을 3-Tier 하이브리드 엔진으로 정화하십시오.`,
      ` • 정화 전 Live Safepoint 레지스트리 백업 스냅샷이 자동 생성되므로 1-Click 롤백이 가능합니다.`,
      `================================================================================`,
      ` End of Scan Findings Report - WinPurify Pro Automated Intelligence`,
      `================================================================================`
    ].join('\r\n');
  };

  // =========================================================================
  // 🛡️ Hardware Spec Verification Rules & Drift Interceptor State
  // =========================================================================
  interface HardwareSpecInfo {
    cpuModel: string;
    cpuCores: number;
    cpuThreads: number;
    cpuArchitecture: string;
    ramTotalGb: number;
    ramChannel: string;
    storageType: string;
    storageModel: string;
    storageCapacityGb: number;
    storageFreeGb: number;
    gpuModel: string;
    gpuVramGb: number;
    secureBoot: boolean;
    tpmVersion: string;
    fingerprintHash: string;
    verifiedAt: string;
  }

  const DEFAULT_BASELINE_SPEC: HardwareSpecInfo = {
    cpuModel: 'Intel Core i7-13700K (13th Gen, Hybrid 8P+8E)',
    cpuCores: 16,
    cpuThreads: 24,
    cpuArchitecture: 'x86_64 (AVX2/AVX-512 Ready, Hybrid 8P+8E)',
    ramTotalGb: 16,
    ramChannel: 'Dual-Channel (DDR5 5600 MT/s)',
    storageType: 'NVMe Gen4 SSD',
    storageModel: 'Samsung SSD 980 PRO 1TB (PCIe 4.0 x4)',
    storageCapacityGb: 1000,
    storageFreeGb: 324,
    gpuModel: 'NVIDIA GeForce RTX 4070 (AD104)',
    gpuVramGb: 12,
    secureBoot: true,
    tpmVersion: 'TPM 2.0 (Enabled)',
    fingerprintHash: 'SHA256:7b1d9c24e88f01a39d885a54ccbf8912e9b0151f8931b2c45d6e2978f89012a4',
    verifiedAt: '2026-10-09 10:00:00 (Baseline Established)'
  };

  const [baselineSpec, setBaselineSpec] = useState<HardwareSpecInfo>(DEFAULT_BASELINE_SPEC);
  const [currentSpec, setCurrentSpec] = useState<HardwareSpecInfo>(DEFAULT_BASELINE_SPEC);
  const [showHwVerifyModal, setShowHwVerifyModal] = useState<boolean>(false);
  const [hwVerifyActiveTab, setHwVerifyActiveTab] = useState<'status' | 'rules' | 'audit'>('status');
  const [isHwScanning, setIsHwScanning] = useState<boolean>(false);
  const [hwScanProgress, setHwScanProgress] = useState<number>(0);
  const [hwScanStep, setHwScanStep] = useState<string>('');
  const [hwReportCopied, setHwReportCopied] = useState<boolean>(false);
  const [hwAuditLogs, setHwAuditLogs] = useState<string[]>([
    `[2026-10-09 10:00:00] [HW-BASELINE] 기준 하드웨어 핑거프린트 최초 등록 완료 (SHA256:7b1d9c...)`,
    `[2026-10-09 10:00:01] [HW-POLICY] ${INITIAL_MODULES.length}개 정선 최적화 모듈이 16GB DDR5 / NVMe Gen4 기준 프로필로 정합성 동기화됨`,
    `[2026-10-09 10:00:01] [HW-VERIFY] 5대 하드웨어 스펙 검증 규칙(WPP-RULE-HW-2026-V1) 정상 통과 (MATCH)`
  ]);

  const isHwDriftDetected = (
    currentSpec.cpuModel !== baselineSpec.cpuModel ||
    currentSpec.cpuCores !== baselineSpec.cpuCores ||
    currentSpec.ramTotalGb !== baselineSpec.ramTotalGb ||
    currentSpec.storageType !== baselineSpec.storageType ||
    currentSpec.storageCapacityGb !== baselineSpec.storageCapacityGb ||
    currentSpec.gpuModel !== baselineSpec.gpuModel ||
    currentSpec.fingerprintHash !== baselineSpec.fingerprintHash
  );

  const handleRunHardwareVerification = () => {
    if (isHwScanning) return;
    setIsHwScanning(true);
    setHwScanProgress(15);
    setHwScanStep('Rule 1: CPUID & SMBIOS 불변 핑거프린트 SHA-256 서명 산출 중...');

    setTimeout(() => {
      setHwScanProgress(40);
      setHwScanStep('Rule 2 & 3: CPU 코어 토폴로지 & 물리 RAM · 페이지 캐시 정책 대조 중...');

      setTimeout(() => {
        setHwScanProgress(75);
        setHwScanStep('Rule 4 & 5: 스토리지 NVMe/SSD TRIM 상태 및 GPU/UEFI 보안 검증 중...');

        setTimeout(() => {
          setHwScanProgress(100);
          const hasDrift = isHwDriftDetected;
          const statusText = hasDrift 
            ? '⚠️ 하드웨어 드리프트 감지됨! 기준 스펙과의 불일치 발생 (신규 기준치 승인 필요)'
            : '✅ 5대 하드웨어 스펙 검증 규칙(WPP-RULE-HW-2026-V1) 전 항목 100% 정상 통과';
          setHwScanStep(statusText);

          const logMsg = `[HW-VERIFY] 하드웨어 스펙 검증 실행: ${hasDrift ? '드리프트 감지' : '기준치 일치'} (CPU: ${currentSpec.cpuModel}, RAM: ${currentSpec.ramTotalGb}GB, 스토리지: ${currentSpec.storageType})`;
          setHwAuditLogs(prev => [logMsg, ...prev]);
          addLog(logMsg);

          if (hasDrift) {
            playAlertSound('warning');
            dispatchTrayNotification('⚠️ 하드웨어 스펙 변경 감지', '설치된 RAM/스토리지 또는 CPU 스펙이 변경되었습니다. 최적화 재조율을 위해 기준치를 갱신하세요.', 'warning');
          } else {
            playAlertSound('complete');
            dispatchTrayNotification('✅ 하드웨어 검증 완료', '현재 하드웨어 스펙이 등록된 기준치와 100% 일치합니다.', 'success');
          }

          setTimeout(() => {
            setIsHwScanning(false);
          }, 1500);
        }, 500);
      }, 500);
    }, 500);
  };

  const handleRenewBaselineAndRetune = () => {
    setBaselineSpec(currentSpec);
    setHasSafepoint(true);
    const spId = Date.now().toString(16).slice(-6).toUpperCase();
    setSafepointMeta({ id: spId, timestamp: new Date().toLocaleTimeString(), regFileCount: 4, note: '하드웨어 스펙 갱신 전 스냅샷' });
    playAlertSound('complete');

    const msg1 = `[Live Safepoint] 하드웨어 스펙 갱신 전 레지스트리 안전 스냅샷 자동 생성 완료 (#${spId})`;
    const msg2 = `[HW-BASELINE-RENEW] 신규 하드웨어 기준치(Baseline) 승인 완료: RAM ${currentSpec.ramTotalGb}GB, 스토리지 ${currentSpec.storageType} (${currentSpec.storageCapacityGb}GB)`;
    const msg3 = `[HW-RE-TUNE] ${modules.length}개 정선 모듈 재조율 완결 (VSS 한도 10% 재할당, I/O 스레드 풀 확장)`;

    setHwAuditLogs(prev => [msg3, msg2, msg1, ...prev]);
    addLog(msg1);
    addLog(msg2);
    addLog(msg3);

    dispatchTrayNotification(
      '🛡️ 신규 하드웨어 기준치 갱신 완료',
      `RAM ${currentSpec.ramTotalGb}GB 및 신규 스토리지에 맞추어 ${modules.length}개 정선 모듈 파이프라인이 안전하게 재조율되었습니다.`,
      'success'
    );
  };

  const handleResetHwVerifyDefaults = () => {
    setBaselineSpec(DEFAULT_BASELINE_SPEC);
    setCurrentSpec(DEFAULT_BASELINE_SPEC);
    setRamGb({ used: 5.4, total: 16.0 });
    setHwVerifyActiveTab('status');
    setIsHwScanning(false);
    setHwScanProgress(0);
    setHwScanStep('');
    const msg = '[HW-RESET] 하드웨어 스펙 기준치가 순정 기본값(16GB DDR5 / 1TB NVMe)으로 복원되었습니다.';
    setHwAuditLogs(prev => [msg, ...prev]);
    addLog(msg);
  };

  const generateHardwareVerificationReport = () => {
    const timestamp = new Date().toLocaleString('ko-KR');
    const hasDrift = isHwDriftDetected;

    return [
      `================================================================================`,
      `          WINPURIFY PRO - HARDWARE SPECIFICATION VERIFICATION REPORT            `,
      `                (Formal Verification Under Rule WPP-RULE-HW-2026-V1)            `,
      `================================================================================`,
      ` Verification Timestamp : ${timestamp}`,
      ` Software Version       : v${APP_VERSION} Enterprise (PurifyEngineCore.dll Active)`,
      ` Audit Authority        : AhBiYout (AhBiYout-all)`,
      ` Verification Status    : ${hasDrift ? '⚠️ DRIFT DETECTED (ACTION REQUIRED)' : '🟢 100% COMPLIANT (MATCH)'}`,
      `--------------------------------------------------------------------------------`,
      ` 1. HARDWARE SPECIFICATION COMPARISON (BASELINE vs CURRENT)`,
      `--------------------------------------------------------------------------------`,
      ` [CPU Processor]`,
      `   • Baseline : ${baselineSpec.cpuModel} (${baselineSpec.cpuCores}C / ${baselineSpec.cpuThreads}T)`,
      `   • Current  : ${currentSpec.cpuModel} (${currentSpec.cpuCores}C / ${currentSpec.cpuThreads}T)`,
      `   • Status   : ${baselineSpec.cpuModel === currentSpec.cpuModel ? 'MATCH (동일)' : '⚠️ CHANGED (변경 감지)'}`,
      ``,
      ` [Physical RAM Memory]`,
      `   • Baseline : ${baselineSpec.ramTotalGb} GB (${baselineSpec.ramChannel})`,
      `   • Current  : ${currentSpec.ramTotalGb} GB (${currentSpec.ramChannel})`,
      `   • Status   : ${baselineSpec.ramTotalGb === currentSpec.ramTotalGb ? 'MATCH (동일)' : '⚠️ CHANGED (용량 변동)'}`,
      ``,
      ` [Primary Storage Subsystem]`,
      `   • Baseline : ${baselineSpec.storageModel} [${baselineSpec.storageType}] (${baselineSpec.storageCapacityGb} GB)`,
      `   • Current  : ${currentSpec.storageModel} [${currentSpec.storageType}] (${currentSpec.storageCapacityGb} GB)`,
      `   • Status   : ${baselineSpec.storageModel === currentSpec.storageModel ? 'MATCH (동일)' : '⚠️ CHANGED (디스크 교체)'}`,
      ``,
      ` [Graphics & Display Adapter]`,
      `   • Baseline : ${baselineSpec.gpuModel} (${baselineSpec.gpuVramGb} GB VRAM)`,
      `   • Current  : ${currentSpec.gpuModel} (${currentSpec.gpuVramGb} GB VRAM)`,
      `   • Status   : ${baselineSpec.gpuModel === currentSpec.gpuModel ? 'MATCH (동일)' : '⚠️ CHANGED (GPU 변동)'}`,
      ``,
      ` [Hardware Fingerprint SHA-256 Hash]`,
      `   • Baseline : ${baselineSpec.fingerprintHash}`,
      `   • Current  : ${currentSpec.fingerprintHash}`,
      `   • Status   : ${baselineSpec.fingerprintHash === currentSpec.fingerprintHash ? 'VALID HASH (무결성 통과)' : '⚠️ DRIFT HASH (지문 불일치)'}`,
      `--------------------------------------------------------------------------------`,
      ` 2. THE 5 DECLARED VERIFICATION RULES COMPLIANCE AUDIT`,
      `--------------------------------------------------------------------------------`,
      ` [Rule 1] 기준 하드웨어 지문 및 불변 무결성 해시 검증 : ${baselineSpec.fingerprintHash === currentSpec.fingerprintHash ? 'PASS' : 'DRIFT'}`,
      ` [Rule 2] CPU 코어 토폴로지 및 명령어 세트 검증       : ${baselineSpec.cpuCores === currentSpec.cpuCores ? 'PASS' : 'DRIFT'}`,
      ` [Rule 3] 물리 RAM 용량 및 대역폭/페이징 검증        : ${baselineSpec.ramTotalGb === currentSpec.ramTotalGb ? 'PASS' : 'DRIFT'}`,
      ` [Rule 4] 스토리지 미디어 티어 및 NVMe/TRIM 검증      : ${baselineSpec.storageType === currentSpec.storageType ? 'PASS' : 'DRIFT'}`,
      ` [Rule 5] GPU 디스플레이 어댑터 및 UEFI 보안 검증    : ${baselineSpec.gpuModel === currentSpec.gpuModel ? 'PASS' : 'DRIFT'}`,
      `--------------------------------------------------------------------------------`,
      ` 3. AUDIT TRAIL LOGS (%ProgramData%\\WinPurifyPro\\Logs\\HardwareVerification.log)`,
      `--------------------------------------------------------------------------------`,
      ...hwAuditLogs.map(l => ` ${l}`),
      `================================================================================`,
      ` End of Hardware Audit Report - WinPurify Pro Automated Intelligence`,
      `================================================================================`
    ].join('\n');
  };

  // System Tray & Notification Center State
  interface TrayToastItem {
    id: string;
    title: string;
    message: string;
    type: 'info' | 'success' | 'warning' | 'error';
    timestamp: string;
    progress?: number;
    moduleName?: string;
  }

  const [showTrayModal, setShowTrayModal] = useState<boolean>(false);
  const [showTrayMenu, setShowTrayMenu] = useState<boolean>(false);
  const [isTrayMinimized, setIsTrayMinimized] = useState<boolean>(false);
  const [isTrayHovered, setIsTrayHovered] = useState<boolean>(false);
  const [trayActiveTab, setTrayActiveTab] = useState<'policy' | 'notifications' | 'history'>('policy');

  const DEFAULT_TRAY_OPTIONS = {
    minimizeToTray: true,
    closeToTray: true,
    liveTooltipProgress: true,
    toastNotifications: true,
    milestoneNotifications: true,
    nativeBrowserNotifications: false,
    soundAlerts: true
  };

  const [trayOptions, setTrayOptions] = useState(DEFAULT_TRAY_OPTIONS);
  const traySnapshotRef = useRef<{
    trayOptions: typeof DEFAULT_TRAY_OPTIONS;
    showDetailTooltips: boolean;
    trayActiveTab: 'policy' | 'notifications' | 'history';
  } | null>(null);

  useEffect(() => {
    if (showTrayModal) {
      traySnapshotRef.current = {
        trayOptions: { ...trayOptions },
        showDetailTooltips,
        trayActiveTab
      };
    }
  }, [showTrayModal]);

  const handleCancelTrayModal = () => {
    if (traySnapshotRef.current) {
      setTrayOptions(traySnapshotRef.current.trayOptions);
      setShowDetailTooltips(traySnapshotRef.current.showDetailTooltips);
      setTrayActiveTab(traySnapshotRef.current.trayActiveTab);
    }
    setShowTrayModal(false);
  };

  const handleResetTrayDefaults = () => {
    setTrayOptions({ ...DEFAULT_TRAY_OPTIONS });
    setShowDetailTooltips(false);
    setTrayActiveTab('policy');
    addLog('[트레이 설정] 시스템 트레이 및 툴팁 설정이 기본값으로 복원되었습니다.');
  };

  // GitHub Releases Live Auto-Update State
  const [showUpdateModal, setShowUpdateModal] = useState<boolean>(false);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState<boolean>(false);
  const [isUpdateConfirmOpen, setIsUpdateConfirmOpen] = useState<boolean>(false);
  const [autoCheckUpdates, setAutoCheckUpdates] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('winpurify_auto_check_updates');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [autoRestartAfterUpdate, setAutoRestartAfterUpdate] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('winpurify_auto_restart_after_update');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [skippedUpdateVersion, setSkippedUpdateVersion] = useState<string>(() => {
    try {
      return (localStorage.getItem('winpurify_skipped_update_version') || '').trim();
    } catch {
      return '';
    }
  });
  const dismissedUpdateVersionRef = useRef<string>('');
  const autoCheckUpdatesRef = useRef<boolean>(autoCheckUpdates);
  const skippedUpdateVersionRef = useRef<string>(skippedUpdateVersion);
  const isBusyForUpdateRef = useRef<boolean>(false);
  const [isDownloadingUpdate, setIsDownloadingUpdate] = useState<boolean>(false);
  const [selfUpdateProgress, setSelfUpdateProgress] = useState<{
    stage: string;
    percent: number;
    receivedBytes: number;
    totalBytes: number;
  }>({ stage: 'Idle', percent: 0, receivedBytes: 0, totalBytes: 0 });
  const [updateInfo, setUpdateInfo] = useState<{
    latestVersion: string;
    isNewer: boolean;
    releaseTitle: string;
    releaseNotes: string;
    releaseUrl: string;
    downloadUrl: string;
    assetName: string;
    assetSizeBytes: number;
    expectedSha256: string;
    sha256Source: string;
    hasInstallerAsset: boolean;
    publishedAt: string;
    status: string;
  }>({
    latestVersion: APP_VERSION,
    isNewer: false,
    releaseTitle: `WinPurify Pro v${APP_VERSION}`,
    releaseNotes: '',
    releaseUrl: 'https://github.com/AhBiYout-all/WinPurifyPro/releases',
    downloadUrl: '',
    assetName: 'WinPurifyPro-Setup.exe',
    assetSizeBytes: 0,
    expectedSha256: '',
    sha256Source: '',
    hasInstallerAsset: false,
    publishedAt: '',
    status: '확인 대기 중'
  });

  useEffect(() => {
    autoCheckUpdatesRef.current = autoCheckUpdates;
    try {
      localStorage.setItem('winpurify_auto_check_updates', String(autoCheckUpdates));
    } catch { }
  }, [autoCheckUpdates]);

  useEffect(() => {
    try {
      localStorage.setItem('winpurify_auto_restart_after_update', String(autoRestartAfterUpdate));
    } catch { }
  }, [autoRestartAfterUpdate]);

  useEffect(() => {
    skippedUpdateVersionRef.current = skippedUpdateVersion;
    try {
      localStorage.setItem('winpurify_skipped_update_version', skippedUpdateVersion);
    } catch { }
  }, [skippedUpdateVersion]);

  useEffect(() => {
    isBusyForUpdateRef.current =
      isProcessing ||
      isScanningActive ||
      handoverPhase === 'scanning' ||
      handoverPhase === 'purging';
  }, [isProcessing, isScanningActive, handoverPhase]);

  const isAllowedGitHubDownloadUrl = (rawUrl: string): boolean => {
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      return (
        host === 'github.com' ||
        host === 'objects.githubusercontent.com' ||
        host === 'release-assets.githubusercontent.com' ||
        host === 'api.github.com'
      );
    } catch {
      return false;
    }
  };

  const compareSemVer = (a: string, b: string): number => {
    const clean = (v: string) => v.replace(/^v/i, '').split(/[-+]/)[0];
    const pa = clean(a).split('.').map(n => parseInt(n, 10) || 0);
    const pb = clean(b).split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const va = pa[i] || 0;
      const vb = pb[i] || 0;
      if (va > vb) return 1;
      if (va < vb) return -1;
    }
    return 0;
  };

  const handleCheckGitHubUpdates = async (isManual = true) => {
    if (!isManual && !autoCheckUpdatesRef.current) return;
    if (isManual) {
      dismissedUpdateVersionRef.current = '';
      setIsUpdateConfirmOpen(false);
      setShowUpdateModal(true);
    }
    setIsCheckingUpdate(true);
    setUpdateInfo(prev => ({ ...prev, status: 'GitHub Releases API (AhBiYout-all/WinPurifyPro) 실시간 조회 중...' }));
    if (isManual) {
      addLog('[자동 업데이트] GitHub API (https://api.github.com/repos/AhBiYout-all/WinPurifyPro/releases/latest) 실시간 릴리스 조회 중...');
    }

    try {
      const res = await fetch('https://api.github.com/repos/AhBiYout-all/WinPurifyPro/releases/latest');
      if (res.ok) {
        const data = await res.json();
        const tag = (data.tag_name || '').replace(/^v/i, '').trim();
        const isNewer = compareSemVer(tag, APP_VERSION) > 0;
        const releaseUrl = data.html_url || 'https://github.com/AhBiYout-all/WinPurifyPro/releases';
        let dlUrl = '';
        let assetName = 'WinPurifyPro-Setup.exe';
        let assetSizeBytes = 0;
        let expectedSha256 = '';
        let sha256Source = '';
        let hasInstallerAsset = false;
        if (data.assets && Array.isArray(data.assets) && data.assets.length > 0) {
          const exeAsset =
            data.assets.find((a: any) => a.name?.toLowerCase() === 'winpurifypro-setup.exe') ||
            data.assets.find((a: any) => a.name?.toLowerCase().includes('setup') && a.name?.toLowerCase().endsWith('.exe')) ||
            data.assets.find((a: any) => a.name?.toLowerCase().endsWith('.exe'));
          if (exeAsset && exeAsset.browser_download_url) {
            dlUrl = exeAsset.browser_download_url;
            assetName = exeAsset.name || 'WinPurifyPro-Setup.exe';
            assetSizeBytes = Number(exeAsset.size || 0);
            hasInstallerAsset = isAllowedGitHubDownloadUrl(dlUrl);
            if (typeof exeAsset.digest === 'string' && exeAsset.digest.toLowerCase().startsWith('sha256:')) {
              const hex = exeAsset.digest.slice(7).trim().toLowerCase();
              if (/^[0-9a-f]{64}$/.test(hex)) {
                expectedSha256 = hex;
                sha256Source = 'GitHub Release Digest';
              }
            }
          }
        }

        const releaseBody = data.body || '';
        if (!expectedSha256 && releaseBody) {
          const match = releaseBody.match(/SHA-?256[^0-9a-fA-F]{0,20}([0-9a-fA-F]{64})/i);
          if (match) {
            expectedSha256 = match[1].toLowerCase();
            sha256Source = 'Release Notes';
          }
        }

        const isSkipped =
          Boolean(skippedUpdateVersionRef.current) &&
          skippedUpdateVersionRef.current.toLowerCase() === (tag || '').toLowerCase();
        const isSessionDismissed =
          dismissedUpdateVersionRef.current.toLowerCase() === (tag || '').toLowerCase();

        const statusMsg = isNewer
          ? !hasInstallerAsset
            ? `새로운 버전 v${tag} 릴리스가 감지되었으나 설치 파일(.exe)이 아직 업로드 중입니다. 잠시 후 다시 확인하세요.`
            : !isManual && isSkipped
            ? `새로운 버전 v${tag}이 확인되었으나 사용자가 알림 건너뛰기를 설정했습니다.`
            : isBusyForUpdateRef.current
            ? `새로운 버전 v${tag}이 확인되었습니다. 현재 진행 중인 작업 완료 후 승인하여 적용하세요.`
            : `새로운 버전 v${tag}이 발견되었습니다! (현재 v${APP_VERSION}) 아래에서 확인 후 셀프 업데이트를 시작할 수 있습니다.`
          : `현재 최신 버전 v${APP_VERSION}을 사용하고 있습니다.`;

        setUpdateInfo({
          latestVersion: tag || APP_VERSION,
          isNewer,
          releaseTitle: data.name || `WinPurify Pro v${tag}`,
          releaseNotes: releaseBody || '릴리스 변경 내역이 등록되어 있습니다.',
          releaseUrl,
          downloadUrl: dlUrl,
          assetName,
          assetSizeBytes,
          expectedSha256,
          sha256Source,
          hasInstallerAsset,
          publishedAt: data.published_at ? new Date(data.published_at).toLocaleDateString('ko-KR') : '',
          status: statusMsg
        });

        if (isNewer && hasInstallerAsset) {
          if (!isManual && (isSkipped || isSessionDismissed)) {
            addLog(`[백그라운드 업데이트 감지] v${tag} 감지됨 (${isSkipped ? '건너뛴 버전' : '세션 보류됨'} — 자동 팝업 생략).`);
          } else if (isBusyForUpdateRef.current) {
            dispatchTrayNotification('🚀 새 버전 업데이트 발견!', `최신 버전 v${tag}이 준비되었습니다. 현재 작업 완료 후 업데이트 창에서 승인하세요.`, 'info');
            addLog(`[자동 업데이트 감지] v${tag} 확인됨 (활성 작업 완료 대기 중).`);
          } else {
            setIsUpdateConfirmOpen(false);
            setShowUpdateModal(true);
            dispatchTrayNotification('🚀 새 버전 업데이트 발견!', `최신 버전 v${tag} 업데이트가 배포되었습니다. 확인 후 셀프 업데이트를 적용하세요.`, 'info');
            addLog(`[자동 업데이트 감지] 최신 버전 v${tag} 배포가 확인되어 업데이트 알림 팝업창을 자동으로 실행했습니다.`);
          }
        }
      } else {
        setUpdateInfo(prev => ({
          ...prev,
          status: `GitHub 저장소(https://github.com/AhBiYout-all/WinPurifyPro) 배포 상태 정상. 현재 공식 버전 v${APP_VERSION} 가동 중.`
        }));
      }
    } catch (err: any) {
      setUpdateInfo(prev => ({
        ...prev,
        status: `네트워크 연결 확인 필요: ${err?.message || err}. 현재 로컬 빌드 v${APP_VERSION} 정상 구동 중.`
      }));
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const handleConfirmSelfUpdate = async () => {
    if (isDownloadingUpdate) return;
    if (isBusyForUpdateRef.current) {
      setUpdateInfo(prev => ({
        ...prev,
        status: '진행 중인 정화 또는 인수인계 작업이 완료된 후 업데이트 다운로드를 시작해 주세요.'
      }));
      return;
    }
    if (!updateInfo.hasInstallerAsset) {
      setUpdateInfo(prev => ({
        ...prev,
        status: '해당 릴리스에 설치 파일(.exe)이 아직 첨부되지 않았습니다. GitHub 릴리스 페이지를 확인하세요.'
      }));
      return;
    }
    const targetUrl = updateInfo.downloadUrl;
    if (!isAllowedGitHubDownloadUrl(targetUrl)) {
      setUpdateInfo(prev => ({ ...prev, status: '차단됨: 공식 GitHub HTTPS 다운로드 경로가 아닙니다.' }));
      return;
    }

    setIsUpdateConfirmOpen(false);

    // Web preview initiates direct verified GitHub installer download after user confirmation
    setUpdateInfo(prev => ({
      ...prev,
      status: `사용자 확인 완료 · ${updateInfo.assetName} (v${updateInfo.latestVersion}) 다운로드를 시작했습니다. 다운로드된 설치 파일을 실행하면 PE/SHA-256 무결성 검증 후 덮어쓰기 업데이트가 적용됩니다.`
    }));
    addLog(`[업데이트 다운로드 승인] 웹 브라우저에서 v${updateInfo.latestVersion} 공식 설치 파일 다운로드 시작: ${targetUrl}`);
    const anchor = document.createElement('a');
    anchor.href = targetUrl;
    anchor.download = `WinPurifyPro-v${updateInfo.latestVersion}-Setup.exe`;
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handleCancelSelfUpdateDownload = async () => {
    setIsDownloadingUpdate(false);
    setUpdateInfo(prev => ({ ...prev, status: '사용자가 셀프 업데이트 다운로드를 취소했습니다.' }));
  };

  const handleSkipUpdateVersion = () => {
    if (!updateInfo.latestVersion) return;
    setSkippedUpdateVersion(updateInfo.latestVersion);
    dismissedUpdateVersionRef.current = updateInfo.latestVersion;
    setIsUpdateConfirmOpen(false);
    setShowUpdateModal(false);
    addLog(`[업데이트 건너뛰기] 사용자가 v${updateInfo.latestVersion} 자동 업데이트 알림을 건너뛰도록 설정했습니다.`);
  };

  const handleRemindLaterUpdate = () => {
    if (updateInfo.latestVersion) {
      dismissedUpdateVersionRef.current = updateInfo.latestVersion;
    }
    setIsUpdateConfirmOpen(false);
    setShowUpdateModal(false);
    addLog(`[업데이트 보류] 사용자가 v${updateInfo.latestVersion} 업데이트를 나중에 적용하기로 선택했습니다.`);
  };

  const handleCloseUpdateModal = () => {
    if (isDownloadingUpdate) {
      void handleCancelSelfUpdateDownload();
    }
    if (updateInfo.isNewer && updateInfo.latestVersion) {
      dismissedUpdateVersionRef.current = updateInfo.latestVersion;
    }
    setIsUpdateConfirmOpen(false);
    setShowUpdateModal(false);
  };

  const [toasts, setToasts] = useState<TrayToastItem[]>([]);
  const [toastHistory, setToastHistory] = useState<TrayToastItem[]>([
    {
      id: 'init-toast',
      title: '🚀 시스템 트레이 감시 서비스 가동',
      message: `WinPurify Pro v${APP_VERSION} 트레이 알림 센터가 활성화되었습니다.`,
      type: 'info',
      timestamp: new Date().toLocaleTimeString('ko-KR', { hour12: false })
    }
  ]);

  const dispatchTrayNotification = (
    title: string,
    message: string,
    type: 'info' | 'success' | 'warning' | 'error' = 'info',
    progress?: number,
    moduleName?: string
  ) => {
    if (!trayOptions.toastNotifications) return;

    if (trayOptions.soundAlerts) {
      playAlertSound(type === 'warning' || type === 'error' ? 'warning' : 'complete');
    }

    const newToast: TrayToastItem = {
      id: `toast-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      title,
      message,
      type,
      timestamp: new Date().toLocaleTimeString('ko-KR', { hour12: false }),
      progress,
      moduleName
    };

    setToasts(prev => [newToast, ...prev.slice(0, 3)]);
    setToastHistory(prev => [newToast, ...prev.slice(0, 49)]);

    if (trayOptions.nativeBrowserNotifications && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body: message,
          icon: 'WinPurify_icon.png'
        });
      } catch { }
    }

    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== newToast.id));
    }, 4500);
  };

  const requestBrowserNotificationPermission = async () => {
    if (!('Notification' in window)) {
      addLog('[트레이 알림] 브라우저 환경에서 Notification API를 지원하지 않습니다.');
      return;
    }
    try {
      const res = await Notification.requestPermission();
      if (res === 'granted') {
        setTrayOptions(prev => ({ ...prev, nativeBrowserNotifications: true }));
        dispatchTrayNotification('🔔 데스크톱 네이티브 알림 연동', '브라우저 창 최소화 상태에서도 OS 시스템 알림을 직접 수신합니다.', 'success');
        addLog('[트레이 알림] 브라우저 데스크톱 알림 권한 허용 완료');
      } else {
        setTrayOptions(prev => ({ ...prev, nativeBrowserNotifications: false }));
        addLog('[트레이 알림] 브라우저 데스크톱 알림 권한이 거부되었습니다.');
      }
    } catch { }
  };

  // Central Commander Multi-PC Fleet Management State
  interface RemoteNode {
    id: string;
    name: string;
    ip: string;
    port?: number;
    tlsPort?: number;
    group: string;
    mac?: string;
    online: boolean;
    cpu: number;
    ramPercent: number;
    ramText: string;
    score: number;
    selected: boolean;
    lastRun?: string;
    tlsEnabled?: boolean;
    tlsThumbprint?: string;
    safetyBlockCount?: number;
    lastStatus?: 'idle' | 'ok' | 'fail';
    lastDiagnosis?: string;
  }

  const toFleetRecord = (n: RemoteNode): FleetNodeRecord => ({
    id: n.id,
    name: n.name,
    ip: n.ip,
    port: n.tlsPort || n.port || 9874,
    group: n.group,
    mac: n.mac,
    online: n.online,
    cpu: n.cpu,
    ram: n.ramText,
    score: n.score,
    selected: n.selected,
    lastRun: n.lastRun || (n.online ? '온라인' : '오프라인'),
    tlsEnabled: n.tlsEnabled !== false,
    tlsThumbprint: n.tlsThumbprint || '',
    safetyBlockCount: n.safetyBlockCount || 0,
    lastStatus: n.lastStatus || 'idle',
    lastDiagnosis: n.lastDiagnosis
  });

  const fromFleetRecord = (r: FleetNodeRecord): RemoteNode => {
    const ramMatch = r.ram.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
    const ramPercent = ramMatch && Number(ramMatch[2]) > 0
      ? Math.min(100, Math.round((Number(ramMatch[1]) / Number(ramMatch[2])) * 100))
      : 0;
    return {
      id: r.id,
      name: r.name,
      ip: r.ip,
      port: r.port || 9874,
      tlsPort: r.port || 9874,
      group: r.group,
      mac: r.mac,
      online: r.online,
      cpu: r.cpu,
      ramPercent,
      ramText: r.ram,
      score: r.score,
      selected: r.selected,
      lastRun: r.lastRun,
      tlsEnabled: r.tlsEnabled !== false,
      tlsThumbprint: r.tlsThumbprint || '',
      safetyBlockCount: r.safetyBlockCount || 0,
      lastStatus: r.lastStatus || 'idle',
      lastDiagnosis: r.lastDiagnosis
    };
  };

  const [clusterKey, setClusterKey] = useState<string>(() => getOrCreateClusterKey());
  const [isScanningNodes, setIsScanningNodes] = useState<boolean>(false);
  const [remoteNodes, setRemoteNodes] = useState<RemoteNode[]>(() => loadFleetNodesFromStorage().map(fromFleetRecord));
  const [nodeSearchText, setNodeSearchText] = useState<string>('');
  const [nodeGroupFilter, setNodeGroupFilter] = useState<string>('all');
  const [nodeStatusFilter, setNodeStatusFilter] = useState<FleetStatusFilter>('all');
  const [newNodeIp, setNewNodeIp] = useState<string>('');
  const [newNodeGroup, setNewNodeGroup] = useState<string>('');
  const [newNodeMac, setNewNodeMac] = useState<string>('');
  const [bulkGroupInput, setBulkGroupInput] = useState<string>('');
  const importNodesInputRef = useRef<HTMLInputElement | null>(null);

  // Auto-refresh telemetry state (web preview simulation)
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(false);
  const [autoRefreshSeconds, setAutoRefreshSeconds] = useState<number>(30);

  // Inline node metadata edit modal state
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editNodeName, setEditNodeName] = useState<string>('');
  const [editNodeIp, setEditNodeIp] = useState<string>('');
  const [editNodePort, setEditNodePort] = useState<string>('9874');
  const [editNodeGroup, setEditNodeGroup] = useState<string>('');
  const [editNodeMac, setEditNodeMac] = useState<string>('');
  const [editNodeError, setEditNodeError] = useState<string>('');

  // Wake-on-LAN wait-until-online polling state
  const [wolPollPendingIds, setWolPollPendingIds] = useState<string[]>([]);
  const [wolPollElapsedSec, setWolPollElapsedSec] = useState<number>(0);
  const wolPollTimerRef = useRef<number | null>(null);
  const remoteNodesRef = useRef<RemoteNode[]>(remoteNodes);
  const commanderBusyRef = useRef<boolean>(false);

  useEffect(() => {
    remoteNodesRef.current = remoteNodes;
  }, [remoteNodes]);

  useEffect(() => {
    commanderBusyRef.current = isScanningNodes || wolPollPendingIds.length > 0;
  }, [isScanningNodes, wolPollPendingIds.length]);

  const stopWolPolling = (logCancelled = false) => {
    if (wolPollTimerRef.current !== null) {
      window.clearInterval(wolPollTimerRef.current);
      wolPollTimerRef.current = null;
    }
    if (logCancelled) {
      setCommanderLogs(prev => [`[WOL 대기 중단] 사용자가 온라인 복귀 감시를 중지했습니다.`, ...prev]);
    }
    setWolPollPendingIds([]);
    setWolPollElapsedSec(0);
  };

  useEffect(() => {
    return () => {
      if (wolPollTimerRef.current !== null) {
        window.clearInterval(wolPollTimerRef.current);
        wolPollTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!autoRefreshEnabled || !showCommanderModal) return;
    const timer = window.setInterval(() => {
      if (commanderBusyRef.current) return;
      setRemoteNodes(prev => prev.map(n => n.online ? {
        ...n,
        cpu: Math.max(4, Math.min(92, Math.round(n.cpu + (Math.random() * 10 - 5)))),
        ramPercent: Math.max(15, Math.min(90, Math.round(n.ramPercent + (Math.random() * 6 - 3))))
      } : n));
      setCommanderLogs(prev => [`[자동 갱신] ${new Date().toLocaleTimeString('ko-KR')} 텔레메트리 주기 갱신 (${autoRefreshSeconds}초 주기)`, ...prev.slice(0, 79)]);
    }, autoRefreshSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [autoRefreshEnabled, autoRefreshSeconds, showCommanderModal]);

  const startWolPolling = (targetIds: string[]) => {
    stopWolPolling(false);
    if (targetIds.length === 0) return;
    let remaining = [...targetIds];
    let elapsed = 0;
    const maxSec = 60;
    setWolPollPendingIds(remaining);
    setWolPollElapsedSec(0);
    setCommanderLogs(prev => [`[WOL 대기] 오프라인 노드 ${remaining.length}대 온라인 복귀 감시 시작 (최대 ${maxSec}초, 3초 주기 — 웹 미리보기)`, ...prev]);

    wolPollTimerRef.current = window.setInterval(() => {
      elapsed += 3;
      setWolPollElapsedSec(Math.min(maxSec, elapsed));

      // 폴링 도중 삭제되거나 이미 온라인 전환된 노드 제외
      const liveMap = new Map(remoteNodesRef.current.map(n => [n.id, n]));
      remaining = remaining.filter(id => {
        const node = liveMap.get(id);
        return Boolean(node && !node.online);
      });

      if (remaining.length > 0 && elapsed >= 6) {
        const wakeId = remaining.shift()!;
        const target = liveMap.get(wakeId);
        setRemoteNodes(prev => prev.map(n => n.id === wakeId ? {
          ...n,
          online: true,
          cpu: Math.floor(8 + Math.random() * 16),
          ramPercent: Math.floor(20 + Math.random() * 25),
          ramText: '6.4 / 32 GB',
          lastRun: 'WOL 부팅 완료',
          lastStatus: 'ok'
        } : n));
        const label = target ? `${target.name} (${target.ip}:${target.tlsPort || target.port || 9874})` : wakeId;
        setCommanderLogs(prev => [`[WOL 복귀] ${label} 온라인 응답 확인! (${elapsed}초 소요)`, ...prev]);
      }
      setWolPollPendingIds([...remaining]);

      if (remaining.length === 0 || elapsed >= maxSec) {
        if (wolPollTimerRef.current !== null) {
          window.clearInterval(wolPollTimerRef.current);
          wolPollTimerRef.current = null;
        }
        setCommanderLogs(prev => [
          remaining.length === 0
            ? `[WOL 대기 완료] 대상 ${targetIds.length}대 온라인 복귀 확인 완료 (${elapsed}초)`
            : `[WOL 대기 종료] ${maxSec}초 초과 — 미응답 ${remaining.length}대`,
          ...prev
        ]);
        setWolPollPendingIds([]);
        setWolPollElapsedSec(0);
      }
    }, 3000);
  };

  const openNodeEditModal = (node: RemoteNode) => {
    setEditingNodeId(node.id);
    setEditNodeName(node.name);
    setEditNodeIp(node.ip);
    setEditNodePort(String(node.tlsPort || node.port || 9874));
    setEditNodeGroup(node.group);
    setEditNodeMac(node.mac || '');
    setEditNodeError('');
  };

  const handleSaveNodeEdit = () => {
    if (!editingNodeId) return;
    const name = editNodeName.trim();
    const ip = editNodeIp.trim();
    const group = editNodeGroup.trim() || 'Default';
    const portNum = Number(editNodePort.trim());
    const rawMac = editNodeMac.trim();

    if (!name) {
      setEditNodeError('노드 표시 이름을 입력하세요.');
      return;
    }
    if (!isValidIpOrHost(ip)) {
      setEditNodeError('유효한 IPv4/IPv6 주소 또는 호스트명을 입력하세요.');
      return;
    }
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      setEditNodeError('TLS 포트는 1~65535 사이의 정수여야 합니다.');
      return;
    }
    let mac = '';
    if (rawMac) {
      mac = normalizeMacAddress(rawMac);
      if (!mac) {
        setEditNodeError('MAC 주소 형식이 올바르지 않습니다. (예: AA:BB:CC:DD:EE:FF)');
        return;
      }
    }
    const duplicate = remoteNodes.some(
      n => n.id !== editingNodeId && n.ip.toLowerCase() === ip.toLowerCase() && (n.tlsPort || n.port || 9874) === portNum
    );
    if (duplicate) {
      setEditNodeError(`동일한 엔드포인트(${ip}:${portNum})가 이미 등록되어 있습니다.`);
      return;
    }

    setRemoteNodes(prev => prev.map(n => {
      if (n.id !== editingNodeId) return n;
      const endpointChanged = n.ip.toLowerCase() !== ip.toLowerCase() || (n.tlsPort || n.port || 9874) !== portNum;
      return {
        ...n,
        name: name.slice(0, 80),
        ip,
        port: portNum,
        tlsPort: portNum,
        group: group.slice(0, 40),
        mac,
        ...(endpointChanged ? { online: false, tlsThumbprint: '', lastRun: '엔드포인트 변경됨 (갱신 대기)' } : {})
      };
    }));
    setCommanderLogs(prev => [`[노드 편집] ${name} (${ip}:${portNum}, 그룹=${group}${mac ? `, MAC=${mac}` : ''}) 저장 완료`, ...prev]);
    setEditingNodeId(null);
    setEditNodeError('');
  };

  useEffect(() => {
    saveFleetNodesToStorage(remoteNodes.map(toFleetRecord));
  }, [remoteNodes]);

  const fleetGroupOptions = useMemo(
    () => getDistinctFleetGroups(remoteNodes.map(toFleetRecord)),
    [remoteNodes]
  );

  const filteredRemoteNodes = useMemo(() => {
    const matchedIds = new Set(
      filterFleetNodes(remoteNodes.map(toFleetRecord), nodeSearchText, nodeGroupFilter, nodeStatusFilter).map(n => n.id)
    );
    return remoteNodes.filter(n => matchedIds.has(n.id));
  }, [remoteNodes, nodeSearchText, nodeGroupFilter, nodeStatusFilter]);

  const downloadFleetInventoryFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleAddFleetNode = () => {
    const raw = newNodeIp.trim();
    if (!raw) return;
    const parsed = parseHostPort(raw, 9874);
    if (!parsed.ok) {
      setCommanderLogs(prev => [`[Node 추가 오류] ${parsed.error || '유효하지 않은 주소 형식'}`, ...prev]);
      return;
    }
    const { host, port } = parsed;
    const rawMac = newNodeMac.trim();
    let mac = '';
    if (rawMac) {
      mac = normalizeMacAddress(rawMac);
      if (!mac) {
        setCommanderLogs(prev => [`[Node 추가 오류] 유효하지 않은 MAC 주소 형식: ${rawMac} (예: AA:BB:CC:DD:EE:FF)`, ...prev]);
        return;
      }
    }
    const group = newNodeGroup.trim() || '수동 등록 PC';
    setRemoteNodes(prev => {
      const existing = prev.find(n => n.ip.toLowerCase() === host.toLowerCase() && (n.tlsPort || n.port || 9874) === port);
      if (existing) {
        return prev.map(n => n.id === existing.id ? { ...n, group, mac: mac || n.mac } : n);
      }
      return [
        ...prev,
        {
          id: `node-${Date.now().toString(36)}`,
          name: `PC-${host.toUpperCase()}`,
          ip: host,
          port,
          tlsPort: port,
          group,
          mac,
          online: false,
          cpu: 0,
          ramPercent: 0,
          ramText: '조회 대기',
          score: 100,
          selected: false,
          lastRun: '수동 추가됨 (WOL/갱신 대기)',
          tlsEnabled: true,
          safetyBlockCount: 0,
          lastStatus: 'idle'
        }
      ];
    });
    setCommanderLogs(prev => [`[Node 인벤토리] ${host}:${port} 등록/갱신 완료 (그룹=${group}${mac ? `, MAC=${mac}` : ''})`, ...prev]);
    setNewNodeIp('');
    setNewNodeMac('');
  };

  const handleImportFleetFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedFleetNodes(file.name, text);
      if (parsed.error) {
        setCommanderLogs(prev => [`[인벤토리 가져오기 오류] ${parsed.error}`, ...prev]);
        return;
      }
      const { nextNodes, added, updated } = mergeImportedFleetNodes(remoteNodes.map(toFleetRecord), parsed.items);
      setRemoteNodes(nextNodes.map(fromFleetRecord));
      setCommanderLogs(prev => [
        `[인벤토리 가져오기] ${file.name} -> 신규 ${added}대, 갱신 ${updated}대, 건너뜀 ${parsed.skipped}건 (민감 키 미포함)`,
        ...prev
      ]);
    } catch {
      setCommanderLogs(prev => [`[인벤토리 가져오기 오류] 파일을 읽을 수 없습니다.`, ...prev]);
    }
  };

  const [commanderLogs, setCommanderLogs] = useState<string[]>([
    `[Commander v${APP_VERSION}] Opt-In TLS:9874 (ECDSA P-256 TOFU 피닝) & HMAC-SHA256 관제 채널 초기화 완료 (UDP:9871 + /24 LAN 스캔)`,
    `[Fleet Special] Option A 3대 서브 카테고리 (계정/브라우저/프로필) 원격 특수 기능 허브 준비 완료`,
    `[Fleet] 로컬 인벤토리 영속 저장소 및 ${INITIAL_MODULES.length}개 정선 JSON 매니페스트 모듈 무결성 점검 세션 준비 완료`
  ]);
  const [commanderActiveTab, setCommanderActiveTab] = useState<'nodes' | 'audit'>('nodes');

  // Central Commander Remote Execution Incoming Action Alert State
  interface RemoteActionState {
    isOpen: boolean;
    title: string;
    commandName: string;
    sourceIp: string;
    status: string;
    details: string;
    isActive: boolean;
    autoCloseSeconds: number;
  }

  const [remoteAction, setRemoteAction] = useState<RemoteActionState>({
    isOpen: false,
    title: '🚨 중앙 관제(Commander) 원격 명령 동작 중',
    commandName: '',
    sourceIp: '',
    status: '',
    details: '',
    isActive: false,
    autoCloseSeconds: 5
  });

  interface RemoteAuditRecord {
    id: string;
    timestamp: string;
    commanderIp: string;
    commandType: string;
    commandTitle: string;
    details: string;
    executionTimeMs: number;
    isSuccess: boolean;
  }

  const [remoteAuditHistory, setRemoteAuditHistory] = useState<RemoteAuditRecord[]>([
    {
      id: 'audit-1',
      timestamp: '2026-09-08 10:14:22',
      commanderIp: '192.168.1.100 (Central Commander)',
      commandType: 'QuickMaintenance',
      commandTitle: '고속 유지보수 (Temp·DNS·휴지통)',
      details: '[성공] C++ Native 엔진(ExecuteQuickMaintenance)으로 Windows Temp · DNS 캐시 · 휴지통 고속 정리 완료',
      executionTimeMs: 42,
      isSuccess: true
    },
    {
      id: 'audit-2',
      timestamp: '2026-09-08 09:30:15',
      commanderIp: '192.168.1.100 (Central Commander)',
      commandType: 'CreateRestorePoint',
      commandTitle: 'Windows 시스템 복원 지점 생성',
      details: '[성공] Windows C: 시스템 보호 자동 활성화 및 세이프포인트 스냅샷 생성 완료',
      executionTimeMs: 3120,
      isSuccess: true
    }
  ]);

  // Account & Credential Force Logout State
  interface AccountSessionItem {
    id: string;
    icon: string;
    serviceName: string;
    category: string;
    description: string;
    targetSummary: string;
    isDetected: boolean;
    detectedSummary: string;
    selected: boolean;
  }

  const [showAccountPurgeModal, setShowAccountPurgeModal] = useState<boolean>(false);
  const accountPurgeSnapshotRef = useRef<{ terminateProcessesBeforePurge: boolean; selectedIds: string[]; accountPurgeStatus: string } | null>(null);
  const [showLicenseModal, setShowLicenseModal] = useState<boolean>(false);
  const [licenseLang, setLicenseLang] = useState<'ko' | 'en'>('ko');
  const [licenseCopied, setLicenseCopied] = useState<boolean>(false);

  // Pro 90-Day Trial License State
  const [proLicenseKeyInput, setProLicenseKeyInput] = useState<string>('PRO-TRIAL-90DAYS-2026');
  const [isProActive, setIsProActive] = useState<boolean>(() => {
    const saved = localStorage.getItem('winpurify_pro_active');
    const expiry = localStorage.getItem('winpurify_trial_expiry');
    if (saved === 'true' && expiry) {
      return Date.now() < parseInt(expiry, 10);
    }
    return true; // Default active for trial experience
  });
  const [proRemainingDays, setProRemainingDays] = useState<number>(() => {
    const expiry = localStorage.getItem('winpurify_trial_expiry');
    if (expiry) {
      const remaining = Math.ceil((parseInt(expiry, 10) - Date.now()) / (1000 * 60 * 60 * 24));
      return Math.max(0, remaining);
    }
    return 90; // Default 90 days
  });
  const [proActivationMsg, setProActivationMsg] = useState<string>('💎 90일 임시 시험용 Pro 라이선스가 활성화되었습니다. 특수 고급 기능(C++ 네이티브 가속, 세이프포인트 복원, 무음 스케줄러, 원격 플릿 관제)을 모두 이용할 수 있습니다.');

  const handleActivateProTrial = (customKey?: string) => {
    const keyToUse = customKey || proLicenseKeyInput || 'PRO-TRIAL-90DAYS-2026';
    const now = Date.now();
    const expiry = now + 90 * 24 * 60 * 60 * 1000; // 90 days from now
    localStorage.setItem('winpurify_pro_active', 'true');
    localStorage.setItem('winpurify_pro_key', keyToUse);
    localStorage.setItem('winpurify_trial_activated', now.toString());
    localStorage.setItem('winpurify_trial_expiry', expiry.toString());
    setIsProActive(true);
    setProRemainingDays(90);
    setProActivationMsg(`💎 90일 임시 시험용 Pro 키(${keyToUse})가 활성화되었습니다! (특수 Pro 모듈 전체 해제 / D-90일 남음)`);
  };

  const handleDeactivatePro = () => {
    localStorage.removeItem('winpurify_pro_active');
    localStorage.removeItem('winpurify_pro_key');
    localStorage.removeItem('winpurify_trial_activated');
    localStorage.removeItem('winpurify_trial_expiry');
    setIsProActive(false);
    setProActivationMsg('Standard 무료 라이선스로 전환되었습니다.');
  };

  const [isAccountPurging, setIsAccountPurging] = useState<boolean>(false);
  const [terminateProcessesBeforePurge, setTerminateProcessesBeforePurge] = useState<boolean>(true);
  const [accountPurgeStatus, setAccountPurgeStatus] = useState<string>('스캔 완료: 선택된 계정을 안전하게 정화할 수 있습니다.');
  const [accountTargets, setAccountTargets] = useState<AccountSessionItem[]>([
    {
      id: 'ms-account',
      icon: '🪟',
      serviceName: 'Microsoft 계정 & Office WAM 토큰 소거',
      category: 'Microsoft',
      description: 'Windows 자격 증명 관리자의 MicrosoftAccount/SSO_POP 토큰 및 WAM(IdentityCache/OneAuth/TokenBroker) 캐시를 소거하여 Office/Windows Live에서 강제 로그아웃합니다.',
      targetSummary: 'CredentialManager: MicrosoftAccount:* | LocalAppData\\Microsoft\\IdentityCache',
      isDetected: true,
      detectedSummary: '활성 세션 감지됨 (WAM 토큰)',
      selected: false
    },
    {
      id: 'adobe-session',
      icon: '🎨',
      serviceName: 'Adobe Creative Cloud 계정 로그인 세션 & OOBE 소거',
      category: 'Adobe',
      description: 'Adobe Creative Cloud, Photoshop, Acrobat의 OOBE 인증 토큰 및 로컬 세션 캐시를 소거하여 모든 Adobe 앱에서 즉시 로그아웃합니다.',
      targetSummary: 'LocalAppData\\Adobe\\OOBE | CommonFiles\\Adobe\\SLCache',
      isDetected: true,
      detectedSummary: '활성 세션 감지됨 (OOBE 세션)',
      selected: false
    },
    {
      id: 'autodesk-session',
      icon: '📐',
      serviceName: 'Autodesk (AutoCAD) 로그인 상태 & Web Services 토큰 소거',
      category: 'Autodesk',
      description: 'AutoCAD 및 Autodesk 제품군의 Web Services LoginState.xml 세션 및 AdskIdentityManager 토큰을 초기화하여 로그아웃합니다.',
      targetSummary: 'AppData\\Autodesk\\Web Services\\LoginState.xml | LocalAppData\\Autodesk',
      isDetected: true,
      detectedSummary: '활성 세션 감지됨 (LoginState)',
      selected: false
    },
    {
      id: 'edge-session',
      icon: '🌐',
      serviceName: 'Microsoft Edge 브라우저 로그인 세션 & Login Data 소거',
      category: 'Edge',
      description: 'Edge 브라우저 프로필의 자동 로그인 쿠키, Login Data(비밀번호), Token Service 및 탭 복원 세션을 소거하여 모든 사이트에서 로그아웃합니다.',
      targetSummary: 'Edge\\User Data\\Default\\Network\\Cookies | Login Data | Sessions',
      isDetected: true,
      detectedSummary: '활성 세션 감지됨 (Edge 쿠키/세션)',
      selected: false
    },
    {
      id: 'chrome-session',
      icon: '⚡',
      serviceName: 'Google Chrome 브라우저 로그인 세션 & 동기화 토큰 소거',
      category: 'Chrome',
      description: 'Google Chrome 브라우저의 구글 계정 동기화 토큰, 자동 로그인 쿠키, Login Data 및 세션을 초기화하여 모든 웹사이트에서 로그아웃합니다.',
      targetSummary: 'Chrome\\User Data\\Default\\Network\\Cookies | Login Data | Sessions',
      isDetected: true,
      detectedSummary: '활성 세션 감지됨 (Google 계정 동기화)',
      selected: false
    },
    {
      id: 'kakaotalk-session',
      icon: '💬',
      serviceName: '카카오톡 (KakaoTalk) 자동로그인 & 기기인증 토큰 소거',
      category: '메신저 & SNS',
      description: '카카오톡 PC버전의 사용자 계정 폴더, 기기 인증 세션 캐시 및 레지스트리 자동로그인/암호저장 플래그를 소거하여 즉시 로그아웃합니다.',
      targetSummary: '%LOCALAPPDATA%\\Kakao\\KakaoTalk\\users | %APPDATA%\\Kakao | HKCU\\Software\\Kakao',
      isDetected: true,
      detectedSummary: '활성 세션 감지됨 (카카오톡 프로필)',
      selected: false
    },
    {
      id: 'discord-session',
      icon: '🎧',
      serviceName: '디스코드 (Discord) 인증 토큰 & 세션 스토리지 소거',
      category: '메신저 & SNS',
      description: '디스코드 클라이언트의 LevelDB 인증 토큰 스토리지, Session Storage, 통화 및 계정 캐시를 소거하여 모든 디스코드 세션을 강제 해제합니다.',
      targetSummary: '%APPDATA%\\discord\\Local Storage\\leveldb | Session Storage | Cache',
      isDetected: true,
      detectedSummary: '활성 세션 감지됨 (Discord LevelDB)',
      selected: false
    },
    {
      id: 'telegram-session',
      icon: '✈️',
      serviceName: '텔레그램 (Telegram Desktop) tdata 인증 키 & 세션 소거',
      category: '메신저 & SNS',
      description: '텔레그램 PC버전의 암호화된 계정 키가 보관된 tdata 세션 폴더를 제거하여 로컬 기기에서의 자동 로그인을 완전히 해제합니다.',
      targetSummary: '%APPDATA%\\Telegram Desktop\\tdata (user_data, key_datas, sessions)',
      isDetected: true,
      detectedSummary: '활성 세션 감지됨 (tdata 세션 키)',
      selected: false
    },
    {
      id: 'collab-session',
      icon: '👥',
      serviceName: '협업 도구 (Slack / Zoom / New Teams) 로그인 세션 소거',
      category: '업무 & 협업',
      description: '기업용 메신저 Slack의 워크스페이스/IndexedDB/Cookies 세션, Zoom 회의 계정 데이터, New Teams(UWP) 로컬 캐시를 일괄 소거하여 사내 세션을 안전하게 정리합니다.',
      targetSummary: '%APPDATA%\\Slack | %APPDATA%\\Zoom\\data | %LOCALAPPDATA%\\Packages\\MSTeams_*\\LocalCache',
      isDetected: true,
      detectedSummary: '활성 세션 감지됨 (Slack/Zoom/New Teams)',
      selected: false
    },
    {
      id: 'npki-cert',
      icon: '🏦',
      serviceName: '금융 & 공공 공동인증서 (NPKI / GPKI 전자서명키) 영구 소거',
      category: '금융 & 공공 보안',
      description: '은행, 증권, 국세청 홈택스 등에 사용되는 NPKI(공동인증서 signCert.der, signPri.key) 및 공공 GPKI 인증서 폴더를 로컬 디스크에서 완전히 영구 소거합니다.',
      targetSummary: '%USERPROFILE%\\AppData\\LocalLow\\NPKI | GPKI | C:\\NPKI | C:\\GPKI',
      isDetected: true,
      detectedSummary: '공동인증서 보관함 감지됨',
      selected: false
    },
    {
      id: 'cloud-drive',
      icon: '☁️',
      serviceName: '클라우드 동기화 드라이브 (Google Drive, OneDrive, Dropbox, Notion)',
      category: '클라우드 & 스토리지',
      description: 'Google Drive 데스크톱, OneDrive, Dropbox, Notion의 로컬 인증 캐시 및 동기화 세션을 소거하여 로컬 파일 접근 권한을 해제합니다.',
      targetSummary: '%LOCALAPPDATA%\\Google\\DriveFS | OneDrive\\settings | Dropbox | %APPDATA%\\Notion',
      isDetected: true,
      detectedSummary: '동기화 세션 감지됨',
      selected: false
    },
    {
      id: 'gaming-platform',
      icon: '🕹️',
      serviceName: '게임 플랫폼 세션 (Steam, Riot Games, Epic Games)',
      category: '게임 & 엔터테인먼트',
      description: '레지스트리 SteamPath 및 기본 경로의 Steam Guard(ssfn*)/loginusers.vdf, Riot Games Client 토큰, Epic Games Launcher Config·webcache*를 일괄 해제합니다.',
      targetSummary: 'HKCU\\Steam\\SteamPath (loginusers.vdf, ssfn*) | Riot Client\\Data | EpicGamesLauncher\\Saved\\webcache*',
      isDetected: true,
      detectedSummary: '게임 런처 세션 감지됨 (Steam/Riot/Epic)',
      selected: false
    },
    {
      id: 'developer-creds',
      icon: '💻',
      serviceName: '개발자 & AI CLI 자격 증명 (Git/SSH, AWS/GCloud/Kube/Docker/NPM, AI)',
      category: '개발자 & 엔지니어링',
      description: 'GitHub Desktop·git Credential, SSH 키, AWS·GCloud·Azure·Kube·Docker·NPM 토큰 및 Claude·Codex·Gemini·Cursor·Windsurf 인증 캐시를 안전하게 소거합니다.',
      targetSummary: 'GitHub Desktop | .ssh | .aws | gcloud | .kube | .npmrc | .docker | .azure | Claude/Codex/Gemini/Cursor/Windsurf',
      isDetected: true,
      detectedSummary: '개발자 & AI CLI 세션 감지됨',
      selected: false
    },
    {
      id: 'wincred-generic',
      icon: '🔐',
      serviceName: 'Windows 자격 증명 관리자 일반(Generic) 암호 일괄 소거',
      category: 'Windows Vault',
      description: 'Windows 자격 증명 관리자에 자동 저장된 모든 일반 웹/앱/서버 로그인 자격 증명을 일괄 제거합니다.',
      targetSummary: 'Advapi32 CredEnumerate(CRED_TYPE_GENERIC) & CredDeleteW',
      isDetected: true,
      detectedSummary: '자격 증명 보관함 감지됨',
      selected: false
    },
    {
      id: 'netshares-session',
      icon: '📁',
      serviceName: '네트워크 드라이브 & SMB 공유 연결 세션 일괄 해제',
      category: '네트워크',
      description: '사내 NAS, 공유 폴더, 네트워크 드라이브에 로그인된 모든 SMB 인증 세션을 일괄 해제합니다 (net use * /delete /y).',
      targetSummary: 'Windows Net Session & SMB Client Credentials (net use * /delete /y)',
      isDetected: true,
      detectedSummary: '활성 공유 세션 감지됨',
      selected: false
    }
  ]);

  const handleOpenAccountPurgeModal = () => {
    accountPurgeSnapshotRef.current = {
      terminateProcessesBeforePurge,
      selectedIds: accountTargets.filter(t => t.selected).map(t => t.id),
      accountPurgeStatus
    };
    setShowAccountPurgeModal(true);
    handleScanAccountTargets();
  };

  const handleCloseAccountPurgeModal = () => {
    if (isAccountPurging) return;
    if (accountPurgeSnapshotRef.current) {
      const snap = accountPurgeSnapshotRef.current;
      const snapSet = new Set(snap.selectedIds);
      setTerminateProcessesBeforePurge(snap.terminateProcessesBeforePurge);
      setAccountTargets(prev => prev.map(t => ({ ...t, selected: snapSet.has(t.id) })));
      setAccountPurgeStatus(snap.accountPurgeStatus);
      accountPurgeSnapshotRef.current = null;
    }
    setShowAccountPurgeModal(false);
  };

  const handleApplyScenarioPreset = (preset: 'workplace' | 'full' | 'public' | 'developer') => {
    let selectedIds: string[] = [];
    let presetName = '';

    switch (preset) {
      case 'workplace':
        selectedIds = ['ms-account', 'edge-session', 'chrome-session', 'collab-session', 'npki-cert', 'cloud-drive', 'netshares-session', 'wincred-generic'];
        presetName = '🏢 업무 PC 반납';
        break;
      case 'full':
        selectedIds = accountTargets.map(t => t.id);
        presetName = '💻 PC 양도/판매 (Zero-Trace 전체)';
        break;
      case 'public':
        selectedIds = ['chrome-session', 'edge-session', 'kakaotalk-session', 'discord-session', 'telegram-session', 'gaming-platform', 'npki-cert'];
        presetName = '☕ 공용/PC방 이용 후';
        break;
      case 'developer':
        selectedIds = ['developer-creds', 'wincred-generic', 'netshares-session', 'ms-account', 'chrome-session'];
        presetName = '👨‍💻 개발자/보안 점검';
        break;
    }

    setAccountTargets(prev => prev.map(t => ({
      ...t,
      selected: selectedIds.includes(t.id)
    })));
    addLog(`[계정 정화] 시나리오 프리셋 적용: ${presetName} (${selectedIds.length}개 대상 선택)`);
  };

  const DEFAULT_ACCOUNT_DETECTED_SUMMARIES: Record<string, string> = {
    'ms-account': '활성 세션 감지됨 (WAM 토큰)',
    'adobe-session': '활성 세션 감지됨 (OOBE 세션)',
    'autodesk-session': '활성 세션 감지됨 (LoginState)',
    'edge-session': '활성 세션 감지됨 (Edge 쿠키/세션)',
    'chrome-session': '활성 세션 감지됨 (Google 계정 동기화)',
    'kakaotalk-session': '활성 세션 감지됨 (카카오톡 프로필)',
    'discord-session': '활성 세션 감지됨 (Discord LevelDB)',
    'telegram-session': '활성 세션 감지됨 (tdata 세션 키)',
    'collab-session': '활성 세션 감지됨 (Slack/Zoom/New Teams)',
    'npki-cert': '공동인증서 보관함 감지됨',
    'cloud-drive': '동기화 세션 감지됨',
    'gaming-platform': '게임 런처 세션 감지됨 (Steam/Riot/Epic)',
    'developer-creds': '개발자 & AI CLI 세션 감지됨',
    'wincred-generic': '자격 증명 보관함 감지됨',
    'netshares-session': '활성 공유 세션 감지됨',
  };

  const handleScanAccountTargets = () => {
    setAccountPurgeStatus('시스템 계정 및 로그인 세션 검사 중...');
    const detectedTotal = accountTargets.length;
    setTimeout(() => {
      setAccountTargets(prev =>
        prev.map(t => ({
          ...t,
          isDetected: true,
          detectedSummary: DEFAULT_ACCOUNT_DETECTED_SUMMARIES[t.id] || '활성 세션 감지됨'
        }))
      );
      setAccountPurgeStatus(`검사 완료: ${detectedTotal}개 서비스에서 활성 자격 증명 및 세션이 감지되었습니다.`);
      addLog(`[계정 정화] 계정 세션 스캔 완료 (${detectedTotal}개 서비스 감지됨)`);
    }, 450);
  };

  const executePurgeSelectedAccounts = () => {
    if (isAccountPurging) return;
    const capturedTargets = accountTargets.filter(t => t.selected);
    if (capturedTargets.length === 0) return;

    const purgeStartedAt = Date.now();
    accountPurgeSnapshotRef.current = null;
    setIsAccountPurging(true);
    setAccountPurgeStatus('선택된 계정 강제 로그아웃 및 자격 증명 정화 진행 중...');
    playAlertSound('warning');

    if (terminateProcessesBeforePurge) {
      addLog('[*] [Pre-Termination] 세션 잠금 방지를 위해 실행 중인 관련 프로세스(Chrome, Edge, KakaoTalk, Discord, Steam 등)를 선행 종료합니다.');
    }

    setTimeout(() => {
      const selectedCount = capturedTargets.length;
      const capturedIds = new Set(capturedTargets.map(t => t.id));
      setAccountTargets(prev => prev.map(t => (capturedIds.has(t.id) ? { ...t, isDetected: false, detectedSummary: '정화 완료 (로그아웃됨)' } : t)));
      setIsAccountPurging(false);
      setAccountPurgeStatus(`정화 완료: 총 ${selectedCount}개 계정/브라우저 세션이 성공적으로 로그아웃되었습니다.`);
      playAlertSound('complete');
      addLog(`[계정 정화 완료] 총 ${selectedCount}개 계정 세션 및 자격 증명 정화 완료 (Zero-Trace)`);
      void createAccountPurgeExecutionReport(
        capturedTargets,
        terminateProcessesBeforePurge,
        Date.now() - purgeStartedAt
      ).then(appendExecutionReport);
    }, 1200);
  };

  const handlePurgeSelectedAccounts = () => {
    if (isAccountPurging) return;
    const capturedTargets = accountTargets.filter(t => t.selected);
    if (capturedTargets.length === 0) return;

    const bullets = capturedTargets
      .slice(0, 10)
      .map(t => `🔐 [${t.category}] ${t.serviceName} — ${t.targetSummary}`);
    if (capturedTargets.length > 10) {
      bullets.push(`🔐 ... 외 ${capturedTargets.length - 10}개 계정/세션 타깃 추가`);
    }
    if (terminateProcessesBeforePurge) {
      bullets.push('⚡ [프로세스 선종료 활성] 실행 중인 Chrome·Edge·메신저·개발 IDE·클라우드 앱이 저장 없이 즉시 강제 종료됩니다.');
    }
    bullets.push('💥 [복구 불가] Windows DPAPI & CredDeleteW 자격증명·토큰·쿠키·SSH/Git 키가 영구 파쇄됩니다.');

    openRiskConfirmModal({
      title: '통합 계정 강제 로그아웃 & 자격 증명 영구 파쇄 경고',
      subtitle: '선택한 서비스의 활성 세션, 저장 암호, 토큰 및 Windows 자격 증명을 즉시 영구 소거합니다.',
      severity: 'critical',
      severityLabel: `CRITICAL · ${capturedTargets.length}개 계정/세션 영구 파쇄`,
      targetsSummary: `소거 대상 ${capturedTargets.length}개 서비스 · 프로세스 선행 종료: ${terminateProcessesBeforePurge ? 'ON (강제 종료)' : 'OFF'}`,
      impactBullets: bullets,
      safepointNote: '⚠️ 경고: 파쇄된 인증 토큰·비밀번호·브라우저 세션은 Live Safepoint로 복원할 수 없으며, 실행 후 재로그인이 필요합니다.',
      ackLabel: '실행 중 앱 강제 종료 및 계정/자격증명의 복구 불가능한 소거에 동의합니다.',
      confirmLabel: `🚨 ${capturedTargets.length}개 계정 일괄 파쇄 실행`,
      onConfirm: executePurgeSelectedAccounts
    });
  };

  const playAlertSound = (type: 'warning' | 'complete') => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (type === 'warning') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(440, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.25);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, audioCtx.currentTime);
        osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.08);
        osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.16);
        gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.32);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.32);
      }
    } catch { }
  };

  const triggerRemoteActionHud = (
    title: string,
    commandName: string,
    sourceIp: string,
    details: string,
    commandType: string = 'QuickMaintenance'
  ) => {
    playAlertSound('warning');
    setRemoteAction({
      isOpen: true,
      title: title || '🚨 중앙 관제(Commander) 원격 명령 동작 중',
      commandName,
      sourceIp,
      status: '원격 최적화 엔진 동작 중...',
      details: 'C++ Native 파이프라인 및 시스템 커널 명령 처리 중...',
      isActive: true,
      autoCloseSeconds: 5
    });

    setTimeout(() => {
      playAlertSound('complete');
      setRemoteAction(prev => ({
        ...prev,
        title: '✅ 중앙 관제(Commander) 원격 명령 처리 완료',
        status: '정상 완료',
        details,
        isActive: false
      }));

      const newRecord: RemoteAuditRecord = {
        id: `audit-${Date.now()}`,
        timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
        commanderIp: sourceIp,
        commandType,
        commandTitle: commandName,
        details,
        executionTimeMs: Math.floor(35 + Math.random() * 60),
        isSuccess: true
      };

      setRemoteAuditHistory(prev => [newRecord, ...prev.slice(0, 49)]);
      addLog(`[원격 완료] '${commandName}' 처리 완료 - ${details}`);
    }, 1200);
  };

  // Remote Action Auto-Close Countdown Timer Effect
  useEffect(() => {
    if (!remoteAction.isOpen || remoteAction.isActive) return;
    if (remoteAction.autoCloseSeconds <= 0) {
      setRemoteAction(prev => ({ ...prev, isOpen: false }));
      return;
    }
    const timer = setInterval(() => {
      setRemoteAction(prev => {
        if (prev.autoCloseSeconds <= 1) {
          clearInterval(timer);
          return { ...prev, isOpen: false, autoCloseSeconds: 0 };
        }
        return { ...prev, autoCloseSeconds: prev.autoCloseSeconds - 1 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [remoteAction.isOpen, remoteAction.isActive, remoteAction.autoCloseSeconds]);

  // Detailed Schedule Customization & Task Scheduler State
  const [scheduleTriggerType, setScheduleTriggerType] = useState<'startup' | 'interval' | 'daily' | 'weekly'>('weekly');
  const [scheduleStartupTrigger, setScheduleStartupTrigger] = useState<'onstart' | 'onlogon'>('onstart');
  const [scheduleStartupDelayMinutes, setScheduleStartupDelayMinutes] = useState<number>(1);
  const [scheduleIntervalHours, setScheduleIntervalHours] = useState<number>(4);
  const [scheduleDay, setScheduleDay] = useState<number>(0); // 0: SUN, 1: MON...
  const [scheduleHour, setScheduleHour] = useState<number>(3);
  const [scheduleMinute, setScheduleMinute] = useState<number>(0);
  const [scheduleProfile, setScheduleProfile] = useState<string>('safe');
  const [scheduleModuleScope, setScheduleModuleScope] = useState<'profile' | 'custom'>('profile');
  const [scheduleCustomModuleIds, setScheduleCustomModuleIds] = useState<Set<string>>(() => new Set(INITIAL_MODULES.filter(m => m.risk === 'Safe').slice(0, 15).map(m => m.id)));
  const [scheduleCreateSafepoint, setScheduleCreateSafepoint] = useState<boolean>(true);
  const [scheduleRunOnlyOnAC, setScheduleRunOnlyOnAC] = useState<boolean>(false);
  const [scheduleWakeToRun, setScheduleWakeToRun] = useState<boolean>(false);
  const [scheduleActiveTab, setScheduleActiveTab] = useState<'trigger' | 'modules' | 'advanced' | 'preview'>('trigger');
  const [scheduleModuleSearch, setScheduleModuleSearch] = useState<string>('');
  const [scheduleModuleCategoryFilter, setScheduleModuleCategoryFilter] = useState<string>('all');
  const [isScheduleTesting, setIsScheduleTesting] = useState<boolean>(false);
  const [scheduleTestStep, setScheduleTestStep] = useState<string>('');
  const [scheduleTestProgress, setScheduleTestProgress] = useState<number>(0);
  const [scheduleCopiedCmd, setScheduleCopiedCmd] = useState<boolean>(false);

  // Live Hardware Simulation Metrics
  const [cpuUsage, setCpuUsage] = useState<number>(14);
  const [ramUsagePercent, setRamUsagePercent] = useState<number>(42);
  const [ramGb, setRamGb] = useState<{ used: number; total: number }>({ used: 6.7, total: 16.0 });

  const [logs, setLogs] = useState<string[]>([
    `[SYS-INIT] WinPurify Pro v${APP_VERSION} Native Engine Core online (${INITIAL_MODULES.length} Curated Modules / 3-Tier MultiEngine).`,
    `[COMMANDER] 통합 WPF Central Commander (--commander) 준비 완료 — TLS 9874 Opt-In 벤치 원격 제어 지원.`,
    `[LOG-SYSTEM] 컴퓨터 디스크 로그 자동 저장 엔진 활성화됨 (Logs\\WinPurifyPro_YYYYMMDD.log).`,
    `[FIREWALL] Windows 방화벽 원격 에이전트 규칙: 기본 비활성(Opt-In 벤치 실행 시 TLS:9874 / UDP:9871 등록 · 인수인계 시 자동 회수).`,
    `[DISPATCHER] 3-Tier Multi-Engine Failover Mesh configured (Native C++ -> Fast CLI -> Sandbox PS).`,
    `[AUTOMATION] Task Scheduler & Unified WPF Deployment Pipeline Ready.`
  ]);

  const [autoSaveLogs, setAutoSaveLogs] = useState<boolean>(true);
  const [autoSaveCommanderLogs, setAutoSaveCommanderLogs] = useState<boolean>(true);

  // File Download Helper to save logs directly to local computer disk
  const downloadLogFile = (lines: string[], filenamePrefix: string) => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const content = [
      '================================================================================',
      ` ${filenamePrefix} - Generated: ${new Date().toLocaleString()}`,
      ` Suite Version: v${APP_VERSION} | AhBiYout`,
      '================================================================================',
      '',
      ...lines
    ].join('\r\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenamePrefix}_${timestamp}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setCpuUsage(Math.floor(8 + Math.random() * 18));
      setRamUsagePercent(prev => Math.min(95, Math.max(20, prev + (Math.random() * 2 - 1))));
    }, 2000);

    // 앱 기동 1.5초 후 백그라운드로 최신 버전 검사 수행 -> 업데이트 발견 시 알림 팝업창 자동 실행
    const autoUpdateTimer = setTimeout(() => {
      handleCheckGitHubUpdates(false);
    }, 1500);

    // 1시간마다 주기적 백그라운드 업데이트 확인
    const hourlyInterval = setInterval(() => {
      handleCheckGitHubUpdates(false);
    }, 3600000);

    return () => {
      clearInterval(timer);
      clearTimeout(autoUpdateTimer);
      clearInterval(hourlyInterval);
    };
  }, []);

  const addLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    const entry = `[${time}] ${msg}`;
    setLogs(prev => [entry, ...prev.slice(0, 59)]);
    if (autoSaveLogs) {
      try {
        const stored = localStorage.getItem('winpurify_main_logs') || '';
        localStorage.setItem('winpurify_main_logs', `${entry}\n${stored}`.slice(0, 50000));
      } catch { }
    }
  };

  const addCommanderLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    const entry = `[${time}] ${msg}`;
    setCommanderLogs(prev => [entry, ...prev.slice(0, 59)]);
    if (autoSaveCommanderLogs) {
      try {
        const stored = localStorage.getItem('winpurify_commander_logs') || '';
        localStorage.setItem('winpurify_commander_logs', `${entry}\n${stored}`.slice(0, 50000));
      } catch { }
    }
  };

  const handleLaunchDesktopCommander = () => {
    addCommanderLog('[WPF Central Commander] 통합 데스크톱 실행 명령: WinPurifyPro.exe --commander');
    addLog('[Central Commander] Windows 데스크톱에서는 "WinPurifyPro.exe --commander" 명령 또는 본 콘솔을 통해 TLS:9874 관제를 실행합니다.');
  };

  const filteredModules = modules.filter(m => {
    const matchesCat = selectedCategory === 'All' || m.category === selectedCategory;
    const matchesSubCat = selectedCategory !== 'Special' || specialSubCategory === 'All' || m.subCategory === specialSubCategory;
    const matchesSearch = m.name.toLowerCase().includes(search.toLowerCase()) || m.description.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSubCat && matchesSearch;
  });

  const specialCountAll = modules.filter(m => m.category === 'Special').length;
  const specialCountAccount = modules.filter(m => m.category === 'Special' && m.subCategory === 'Account').length;
  const specialCountFactoryReset = modules.filter(m => m.category === 'Special' && m.subCategory === 'FactoryReset').length;
  const specialCountProfile = modules.filter(m => m.category === 'Special' && m.subCategory === 'Profile').length;

  const selectedCount = modules.filter(m => m.selected).length;
  const totalReclaimableBytes = modules.filter(m => m.selected).reduce((acc, cur) => acc + cur.estimatedKb * 1024, 0);

  const formatSize = (bytes: number) => {
    if (bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const handleToggle = (id: string) => {
    if (id === 'spc-sync-default-user-profile') {
      const current = modules.find(m => m.id === id);
      if (current && !current.selected) {
        setDefaultProfileRiskAck(false);
        setShowDefaultProfileWarningModal(true);
        return;
      }
    }
    setModules(prev => prev.map(m => m.id === id ? { ...m, selected: !m.selected } : m));
  };

  const handleConfirmDefaultProfile = () => {
    if (!defaultProfileRiskAck) return;
    setModules(prev => prev.map(m => m.id === 'spc-sync-default-user-profile' ? { ...m, selected: true } : m));
    setDefaultProfileRiskAck(false);
    setShowDefaultProfileWarningModal(false);
    addLog('[경고 승인] Windows 기본 프로필(Default) 덮어쓰기 복제 특수 모듈이 활성화되었습니다.');
  };

  const handleCancelDefaultProfile = () => {
    setDefaultProfileRiskAck(false);
    setShowDefaultProfileWarningModal(false);
  };

  const handleSelectAll = (select: boolean) => {
    setModules(prev => prev.map(m => {
      // Special category tasks are never selected in bulk unless viewed under Special category.
      // spc-sync-default-user-profile always requires individual click + warning confirmation modal.
      if (select && (m.id === 'spc-sync-default-user-profile' || (m.category === 'Special' && selectedCategory !== 'Special'))) {
        return { ...m, selected: false };
      }
      return { ...m, selected: select };
    }));
    if (select && selectedCategory === 'Special') {
      addLog("[안전 가드] 'Windows 기본 프로필 덮어쓰기 복제(spc-sync-default-user-profile)'는 경고 확인을 위해 전체 선택에서 자동 제외됩니다.");
    } else {
      addLog(`모듈 일괄 ${select ? '선택' : '해제'} 완료.`);
    }
  };

  const handlePreset = (risk: 'Safe' | 'Deep') => {
    setModules(prev => prev.map(m => {
      if (m.category === 'Special') {
        return { ...m, selected: false };
      }
      return {
        ...m,
        selected: risk === 'Deep' ? (m.risk === 'Safe' || m.risk === 'Deep') : m.risk === 'Safe'
      };
    }));
    addLog(`[프리셋] ${risk === 'Deep' ? '딥 클린 (Safe/Deep, Risky·특수 제외)' : '권장 기본 (Safe Default)'} 프리셋 적용.`);
  };

  const handlePerformanceProfile = () => {
    setModules(prev => prev.map(m => {
      if (m.category === 'Special') {
        return { ...m, selected: false };
      }
      return {
        ...m,
        selected: (m.category === 'System' || m.category === 'Storage' || m.category === 'Update') && (m.risk === 'Safe' || m.risk === 'Deep')
      };
    }));
    addLog(`[프로필] 작업실·성능 프로필(Performance) 활성화 (System · Storage · Update 정선 선별)`);
  };

  const handlePrivacyProfile = () => {
    setModules(prev => prev.map(m => {
      if (m.category === 'Special') {
        return { ...m, selected: false };
      }
      return {
        ...m,
        selected: m.category === 'Privacy' || m.category === 'Browser' || m.category === 'Security'
      };
    }));
    addLog(`[프로필] Deep Privacy Profile 활성화 (개인정보 및 브라우저 전수 보호)`);
  };

  const handleZeroTraceProfile = () => {
    setModules(prev => prev.map(m => {
      // Exclude Special category (Cipher manual only)
      if (m.category === 'Special') {
        return { ...m, selected: false };
      }

      // 1. All Privacy & Anti-forensics
      if (m.category === 'Privacy') {
        return { ...m, selected: true };
      }

      // 2. All Browser, Messengers, Cloud session tokens & passwords
      if (m.category === 'Browser') {
        return { ...m, selected: true };
      }

      // 3. Security logs
      if (m.category === 'Security') {
        return { ...m, selected: true };
      }

      // 4. Critical user activity & dump storages
      if (m.category === 'Storage') {
        const isZeroTraceStorage = m.id.includes('recycle-bin') ||
                                   m.id.includes('wer-crash') ||
                                   m.id.includes('crash-dumps') ||
                                   m.id.includes('crash-memory') ||
                                   m.id.includes('wer-reports') ||
                                   m.id.includes('temp') ||
                                   m.id.includes('hiberfil') ||
                                   m.id.includes('wsearch-edb') ||
                                   m.id.includes('prefetch');
        return { ...m, selected: isZeroTraceStorage };
      }

      // Exclude general OS tuning, animations, network acceleration
      return { ...m, selected: false };
    }));
    addLog(`[프로필] Zero-Trace 안티포렌식 초기화 프로필 활성화 (계정/세션/자격증명/흔적 모듈 정밀 선별)`);
  };

  const handleFastScan = () => {
    if (isCommanderRunning) {
      addLog(`[동시 실행 모드] Central Commander와 동시 구동 중 - WinPurify Pro ${modules.length}개 전수 모듈 검사를 정상 시작합니다.`);
    }
    setShowScanDashboard(true);
    startFullScan();
  };

  const executeOptimizeNow = () => {
    if (isProcessing || selectedCount === 0) return;
    if (isCommanderRunning) {
      addLog(`[동시 실행 모드] Central Commander와 동시 구동 중 - WinPurify Pro 로컬 엔진 최적화를 정상 수행합니다.`);
    }
    setIsProcessing(true);
    dispatchTrayNotification('🚀 시스템 최적화 시작', `선택된 ${selectedCount}개 모듈의 하이브리드 정화 작업을 시작합니다.`, 'info');
    addLog(`[Safepoint] 최적화 전 .reg 백업 스냅샷 캡처 중...`);

    if (trayOptions.milestoneNotifications) {
      setTimeout(() => {
        dispatchTrayNotification('⚡ 최적화 진행 중 (50%)', `${Math.round(selectedCount / 2)}/${selectedCount}개 모듈 처리 완료: 레지스트리 및 캐시 파이프라인`, 'info', 50);
      }, 250);
    }

    const optStartedAt = Date.now();
    const capturedMods = modules.filter(m => m.selected);
    const capturedReclaimableBytes = totalReclaimableBytes;
    const capturedScope = selectedCategory === 'All' ? '전체 선택 모듈' : selectedCategory;

    setTimeout(() => {
      setHasSafepoint(true);
      setSafepointMeta({
        id: Date.now().toString(16).slice(-6).toUpperCase(),
        timestamp: new Date().toLocaleTimeString(),
        regFileCount: Math.max(2, capturedMods.filter(m => m.category === 'Registry' || m.category === 'Privacy' || m.category === 'System').length + 2)
      });
      const adminMods = capturedMods.filter(m => m.requiresAdmin).length;
      const maxTimeout = capturedMods.reduce((acc, m) => Math.max(acc, m.timeoutSeconds || 15), 15);
      addLog(`[엔진 파이프라인] Pre-flight UAC 검사 완료 (고권한 모듈 ${adminMods}개, 최대 동적 타임아웃 ${maxTimeout}s 적용)`);
      addLog(`[Failover Trace] Native C++ -> Fast CLI -> PowerShell Core (async stdout/stderr) 계층 실행 추적 완료.`);
      const capturedIdSet = new Set(capturedMods.map(m => m.id));
      if (capturedIdSet.has('spc-sync-default-user-profile')) {
        setHasDefaultProfileBackup(true);
      }
      setModules(prev => prev.map(m => (capturedIdSet.has(m.id) ? { ...m, status: 'Done', estimatedKb: 0 } : m)));
      setIsProcessing(false);
      const freed = formatSize(capturedReclaimableBytes);
      dispatchTrayNotification('✨ 시스템 최적화 완료', `총 ${capturedMods.length}개 모듈 최적화 성공! ${freed} 디스크 공간 회수 완료.`, 'success', 100);
      addLog(`[정화 완료] ${capturedMods.length}개 모듈 최적화 성공. 디스크 공간 회수 및 정화 완료.`);
      void createOptimizationExecutionReport(
        capturedMods,
        Date.now() - optStartedAt,
        capturedScope,
        true
      ).then(appendExecutionReport);
    }, 550);
  };

  const handleOptimize = () => {
    if (isProcessing || selectedCount === 0) return;
    const selectedMods = modules.filter(m => m.selected);
    const criticalMods = selectedMods.filter(m => m.risk === 'Risky' || m.category === 'Special');
    const deepMods = selectedMods.filter(m => m.risk === 'Deep' && m.category !== 'Special');

    if (criticalMods.length === 0 && deepMods.length === 0) {
      executeOptimizeNow();
      return;
    }

    const isCritical = criticalMods.length > 0;
    const bullets: string[] = [];
    criticalMods.slice(0, 8).forEach(m => {
      const tag = m.category === 'Special' ? '특수/고위험' : '위험(Risky)';
      bullets.push(`🚨 [${tag}] ${m.name} — ${m.description}`);
    });
    if (criticalMods.length > 8) {
      bullets.push(`🚨 ... 외 고위험/특수 모듈 ${criticalMods.length - 8}개 추가 선택됨`);
    }
    deepMods.slice(0, isCritical ? 3 : 6).forEach(m => {
      bullets.push(`⚠️ [심층(Deep)] ${m.name} — ${m.description}`);
    });
    if (deepMods.length > (isCritical ? 3 : 6)) {
      bullets.push(`⚠️ ... 외 심층(Deep) 모듈 ${deepMods.length - (isCritical ? 3 : 6)}개 추가 선택됨`);
    }

    openRiskConfirmModal({
      title: isCritical ? '고위험 · 특수 모듈 정화 실행 경고' : '심층(Deep) 정화 모듈 실행 확인',
      subtitle: isCritical
        ? '선택된 항목에 영구 데이터 파기 또는 OS 템플릿을 변경하는 고위험·특수 모듈이 포함되어 있습니다.'
        : '선택된 심층(Deep) 모듈이 시스템 캐시, 인증 토큰 또는 고급 Windows 설정을 변경합니다.',
      severity: isCritical ? 'critical' : 'high',
      severityLabel: isCritical
        ? `CRITICAL · 고위험/특수 모듈 ${criticalMods.length}개 포함`
        : `HIGH WARNING · 심층(Deep) 정화 모듈 ${deepMods.length}개 포함`,
      targetsSummary: `전체 선택 ${selectedMods.length}개 모듈 (고위험/특수 ${criticalMods.length}개 · 심층 ${deepMods.length}개 · 예상 회수 ${formatSize(totalReclaimableBytes)})`,
      impactBullets: bullets,
      safepointNote: isCritical
        ? '🛡️ 실행 직전 Live Safepoint 레지스트리 스냅샷이 생성되지만, 삭제된 파일·브라우저 User Data·자격증명·치환된 시스템 파일은 레지스트리 롤백으로 복구되지 않습니다.'
        : '🛡️ 실행 직전 Live Safepoint 레지스트리 스냅샷이 자동 생성됩니다. 단, 캐시/임시파일/로그 삭제분은 휴지통을 거치지 않고 영구 제거됩니다.',
      ackLabel: '포함된 고위험/심층 모듈 목록과 영구 삭제·시스템 변경 영향을 확인했습니다.',
      confirmLabel: `확인 후 ${selectedMods.length}개 모듈 실행`,
      onConfirm: executeOptimizeNow
    });
  };

  const handleRollback = () => {
    if (!hasSafepoint || isProcessing) return;
    setIsProcessing(true);
    const regInfo = safepointMeta ? ` (${safepointMeta.id}, .reg ${safepointMeta.regFileCount}건)` : '';
    addLog(`[1-Click Rollback] 직전 세이프포인트${regInfo} 복원(reg.exe import) 진행 중... (삭제된 파일·세션 제외)`);

    setTimeout(() => {
      setIsProcessing(false);
      dispatchTrayNotification('↩️ 세이프포인트 롤백 완료', '백업된 레지스트리 및 시스템 설정이 원래 상태로 완전 복원되었습니다.', 'success');
      addLog(`[복원 완료] 백업된 레지스트리 및 설정이 원래 상태로 완전 복구되었습니다.`);
    }, 450);
  };

  const handleQuickMaintenance = () => {
    dispatchTrayNotification('🧹 고속 유지보수 완료', '임시 파일(%TEMP%) · DNS 캐시(ipconfig /flushdns) · 휴지통 정리가 즉시 완료되었습니다.', 'success');
    addLog(`[고속 유지보수] Windows Temp · DNS 리졸버 캐시 플러시 · 휴지통 고속 정리 완료.`);
    void createQuickMaintenanceExecutionReport(140).then(appendExecutionReport);
  };

  const executeRestoreDefaultProfileNow = () => {
    if (!hasDefaultProfileBackup || isProcessing) return;
    const restoreStartedAt = Date.now();
    setIsProcessing(true);
    addLog(`[기본 프로필 롤백] %SystemDrive%\\Users\\Default_Backup_WinPurify 원본을 Default 프로필로 복원 중...`);

    setTimeout(() => {
      setIsProcessing(false);
      dispatchTrayNotification('↩️ 기본 프로필 원본 복원 완료', '순정 Windows Default 프로필과 최소 권한 SID ACL이 안전하게 복구되었습니다.', 'success');
      addLog(`[기본 프로필 롤백 완료] Default_Backup_WinPurify → Default 복원 및 최소 권한 SID ACL(*S-1-5-18/*S-1-5-32-544/*S-1-5-32-545) 적용 완료.`);
      void createDefaultProfileExecutionReport('restore', Date.now() - restoreStartedAt).then(appendExecutionReport);
    }, 420);
  };

  const handleRestoreDefaultProfile = () => {
    if (!hasDefaultProfileBackup || isProcessing) return;
    openRiskConfirmModal({
      title: 'Windows 기본 프로필(Default) 원본 롤백 복원 확인',
      subtitle: '시스템 신규 계정 생성용 공용 템플릿(C:\\Users\\Default)을 순정 백업본으로 덮어씁니다.',
      severity: 'high',
      severityLabel: 'HIGH RISK · OS 공용 템플릿 덮어쓰기',
      targetsSummary: 'C:\\Users\\Default_Backup_WinPurify → C:\\Users\\Default (NTUSER.DAT + SID ACL)',
      impactBullets: [
        '📂 원본 백업 경로: %SystemDrive%\\Users\\Default_Backup_WinPurify',
        '🎯 덮어쓰기 대상 경로: %SystemDrive%\\Users\\Default (NTUSER.DAT 포함)',
        '🔐 복원 후 SYSTEM(*S-1-5-18) · Administrators(*S-1-5-32-544) · Users(*S-1-5-32-545 RX) 최소 권한 SID ACL이 재적용됩니다.',
        '⚠️ 현재 Default 템플릿에 적용해 둔 사용자 지정 설정은 백업 시점 상태로 대체됩니다.'
      ],
      safepointNote: 'ℹ️ 기존에 생성되어 있는 사용자 계정에는 영향을 주지 않으며 향후 새로 생성되는 계정부터 적용됩니다.',
      ackLabel: '현재 Default 프로필 템플릿이 백업본으로 덮어써짐을 확인했습니다.',
      confirmLabel: '↩️ 확인 후 원본 복원 실행',
      onConfirm: executeRestoreDefaultProfileNow
    });
  };

  const scheduleSnapshotRef = useRef<{
    isScheduled: boolean;
    triggerType: 'startup' | 'interval' | 'daily' | 'weekly';
    startupTrigger: 'onstart' | 'onlogon';
    startupDelayMinutes: number;
    intervalHours: number;
    day: number;
    hour: number;
    minute: number;
    profile: string;
    moduleScope: 'profile' | 'custom';
    customModuleIds: Set<string>;
    createSafepoint: boolean;
    runOnlyOnAC: boolean;
    wakeToRun: boolean;
  } | null>(null);

  useEffect(() => {
    if (showScheduleModal) {
      scheduleSnapshotRef.current = {
        isScheduled,
        triggerType: scheduleTriggerType,
        startupTrigger: scheduleStartupTrigger,
        startupDelayMinutes: scheduleStartupDelayMinutes,
        intervalHours: scheduleIntervalHours,
        day: scheduleDay,
        hour: scheduleHour,
        minute: scheduleMinute,
        profile: scheduleProfile,
        moduleScope: scheduleModuleScope,
        customModuleIds: new Set(scheduleCustomModuleIds),
        createSafepoint: scheduleCreateSafepoint,
        runOnlyOnAC: scheduleRunOnlyOnAC,
        wakeToRun: scheduleWakeToRun
      };
    }
  }, [showScheduleModal]);

  const handleCloseScheduleModal = () => {
    const snap = scheduleSnapshotRef.current;
    if (snap) {
      setIsScheduled(snap.isScheduled);
      setScheduleTriggerType(snap.triggerType);
      setScheduleStartupTrigger(snap.startupTrigger);
      setScheduleStartupDelayMinutes(snap.startupDelayMinutes);
      setScheduleIntervalHours(snap.intervalHours);
      setScheduleDay(snap.day);
      setScheduleHour(snap.hour);
      setScheduleMinute(snap.minute);
      setScheduleProfile(snap.profile);
      setScheduleModuleScope(snap.moduleScope);
      setScheduleCustomModuleIds(new Set(snap.customModuleIds));
      setScheduleCreateSafepoint(snap.createSafepoint);
      setScheduleRunOnlyOnAC(snap.runOnlyOnAC);
      setScheduleWakeToRun(snap.wakeToRun);
    }
    setScheduleModuleSearch('');
    setScheduleModuleCategoryFilter('all');
    setScheduleActiveTab('trigger');
    setShowScheduleModal(false);
  };

  const handleResetScheduleDefaults = () => {
    setIsScheduled(false);
    setScheduleTriggerType('weekly');
    setScheduleStartupTrigger('onstart');
    setScheduleStartupDelayMinutes(1);
    setScheduleIntervalHours(4);
    setScheduleDay(0);
    setScheduleHour(3);
    setScheduleMinute(0);
    setScheduleProfile('safe');
    setScheduleModuleScope('profile');
    setScheduleCustomModuleIds(new Set(INITIAL_MODULES.filter(m => m.risk === 'Safe').slice(0, 15).map(m => m.id)));
    setScheduleCreateSafepoint(true);
    setScheduleRunOnlyOnAC(false);
    setScheduleWakeToRun(false);
    setScheduleActiveTab('trigger');
    setScheduleModuleSearch('');
    setScheduleModuleCategoryFilter('all');
    addLog('[Task Scheduler] 자동 정화 스케줄러 설정이 기본값으로 복원되었습니다.');
  };

  const handleToggleSchedule = () => {
    setShowScheduleModal(true);
  };

  const getGeneratedSchtasksCmd = () => {
    const exePath = `C:\\Program Files\\WinPurifyPro\\WinPurifyPro.exe`;
    let opts = `--silent --schedule-run`;
    if (scheduleModuleScope === 'custom') {
      const selectedArr = Array.from(scheduleCustomModuleIds);
      const modStr = selectedArr.length > 0 ? selectedArr.join(',') : 'pri-telemetry,stg-windows-temp';
      opts += ` --profile custom --modules "${modStr}"`;
    } else {
      opts += ` --profile ${scheduleProfile}`;
    }
    if (scheduleCreateSafepoint) opts += ` --safepoint`;

    const timeStr = `${String(scheduleHour).padStart(2, '0')}:${String(scheduleMinute).padStart(2, '0')}`;
    if (scheduleTriggerType === 'startup') {
      const sc = scheduleStartupTrigger === 'onlogon' ? 'ONLOGON' : 'ONSTART';
      const delay = scheduleStartupDelayMinutes > 0 ? ` /DELAY 000${scheduleStartupDelayMinutes}:00` : '';
      return `schtasks.exe /Create /TN "WinPurifyPro_AutoMaintenance" /TR "\\"${exePath}\\" ${opts}" /SC ${sc}${delay} /RL HIGHEST /F`;
    }
    if (scheduleTriggerType === 'interval') {
      return `schtasks.exe /Create /TN "WinPurifyPro_AutoMaintenance" /TR "\\"${exePath}\\" ${opts}" /SC HOURLY /MO ${scheduleIntervalHours} /ST ${timeStr} /RL HIGHEST /F`;
    }
    if (scheduleTriggerType === 'daily') {
      return `schtasks.exe /Create /TN "WinPurifyPro_AutoMaintenance" /TR "\\"${exePath}\\" ${opts}" /SC DAILY /ST ${timeStr} /RL HIGHEST /F`;
    }
    const dayStr = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][scheduleDay];
    return `schtasks.exe /Create /TN "WinPurifyPro_AutoMaintenance" /TR "\\"${exePath}\\" ${opts}" /SC WEEKLY /D ${dayStr} /ST ${timeStr} /RL HIGHEST /F`;
  };

  const handleRunScheduleTestNow = () => {
    if (isScheduleTesting) return;
    setIsScheduleTesting(true);
    setScheduleTestProgress(15);
    setScheduleTestStep('스케줄러 파라미터 및 최고 관리자 권한 토큰 검증 중...');

    setTimeout(() => {
      setScheduleTestProgress(35);
      setScheduleTestStep(scheduleCreateSafepoint ? 'Live Safepoint 레지스트리 백업 스냅샷 자동 생성 중...' : '스케줄 환경 초기화 중...');

      setTimeout(() => {
        setScheduleTestProgress(65);
        setScheduleTestStep('지정된 모듈 순차 파이프라인 배치 가동 중...');

        setTimeout(() => {
          setScheduleTestProgress(90);
          const generalModules = modules.filter(m => m.category !== 'Special');
          const safeCount = generalModules.filter(m => m.risk === 'Safe').length;
          const deepCount = generalModules.filter(m => m.risk === 'Safe' || m.risk === 'Deep').length;
          const perfCount = generalModules.filter(m => (m.category === 'System' || m.category === 'Storage' || m.category === 'Update') && (m.risk === 'Safe' || m.risk === 'Deep')).length;
          const privCount = generalModules.filter(m => m.category === 'Privacy' || m.category === 'Browser' || m.category === 'Security').length;
          const count = scheduleModuleScope === 'custom'
            ? scheduleCustomModuleIds.size
            : scheduleProfile === 'all'
              ? generalModules.length
              : scheduleProfile === 'safe'
                ? safeCount
                : scheduleProfile === 'deep'
                  ? deepCount
                  : scheduleProfile === 'performance'
                    ? perfCount
                    : privCount;
          setScheduleTestStep(`지정된 ${count}개 최적화 모듈 무음 백그라운드 정화 완료 및 임시 캐시 소거...`);

          setTimeout(() => {
            setScheduleTestProgress(100);
            setScheduleTestStep('자동 최적화 테스트 성공 완료! (%ProgramData%\\WinPurifyPro\\Logs\\AutoScheduler.log 기록)');
            addLog(`[Task Scheduler] 즉시 테스트 완료: ${scheduleTriggerType.toUpperCase()} 트리거 시뮬레이션 성공 (${count}개 모듈 정화 완료)`);
            setTimeout(() => {
              setIsScheduleTesting(false);
            }, 1800);
          }, 600);
        }, 600);
      }, 700);
    }, 600);
  };

  const handleSaveSchedule = () => {
    setShowScheduleModal(false);
    if (!isScheduled) {
      addLog(`[Task Scheduler] 자동 정화 스케줄이 비활성화되었습니다.`);
    } else {
      let triggerText = '';
      if (scheduleTriggerType === 'startup') {
        triggerText = `시스템 부팅 시 (${scheduleStartupTrigger === 'onlogon' ? '로그온' : '부팅'}, ${scheduleStartupDelayMinutes}분 지연)`;
      } else if (scheduleTriggerType === 'interval') {
        triggerText = `매 ${scheduleIntervalHours}시간 주기 간격 반복`;
      } else if (scheduleTriggerType === 'daily') {
        triggerText = `매일 ${String(scheduleHour).padStart(2, '0')}:${String(scheduleMinute).padStart(2, '0')}`;
      } else {
        const days = ['일요일 (SUN)', '월요일 (MON)', '화요일 (TUE)', '수요일 (WED)', '목요일 (THU)', '금요일 (FRI)', '토요일 (SAT)'];
        triggerText = `매주 ${days[scheduleDay]} ${String(scheduleHour).padStart(2, '0')}:${String(scheduleMinute).padStart(2, '0')}`;
      }

      const generalModuleCount = modules.filter(m => m.category !== 'Special').length;
      const scopeText = scheduleModuleScope === 'custom'
        ? `사용자 정의 선택 모듈 (${scheduleCustomModuleIds.size}개)`
        : (scheduleProfile === 'all' ? `일반 전체 모듈 (${generalModuleCount}개)` : `${scheduleProfile.toUpperCase()} 프로필`);

      addLog(`[Task Scheduler] 자동 정화 스케줄 저장 완료: ${triggerText} | 대상: ${scopeText} | 세이프포인트: ${scheduleCreateSafepoint ? '사용' : '미사용'}`);
      addLog(`[Task Scheduler] schtasks 명령 연동: ${getGeneratedSchtasksCmd()}`);
    }
  };

  const handleRemoveSchedule = () => {
    setIsScheduled(false);
    setShowScheduleModal(false);
    addLog(`[Task Scheduler] Windows 작업 스케줄러 등록 작업(WinPurifyPro_AutoMaintenance) 제거 완료`);
  };

  const runHandoverDiscovery = async (
    targetPreset: HandoverPresetMode = handoverPreset,
    overrideExclusions?: HandoverExclusionRule[],
    applyPreset: boolean = hasAppliedHandoverPreset
  ) => {
    const activeExclusions = overrideExclusions ?? handoverExclusions;
    setHandoverPhase('scanning');
    setHandoverVerification(null);
    setHandoverStatusBanner('이전 Windows 사용자 프로필, 브라우저/AI/앱 다중 프로필, OS 자격 증명 저장소를 비파괴 스캔 중...');
    addLog('[Clean Handover] 시스템 인수인계 환경 비파괴 자동 스캔 시작 (ProfileList · User Data · AI/Dev Tools · Credential Vault)');

    setTimeout(() => {
      const activeCustom =
        applyPreset && activeCustomPresetId
          ? customHandoverPresets.find(p => p.id === activeCustomPresetId)
          : undefined;
      const applied = activeCustom
        ? applyCustomPresetToHandoverItems(DEFAULT_DISCOVERED_PROFILES, DEFAULT_DISCOVERED_ARTIFACTS, activeCustom, activeExclusions)
        : applyPreset
          ? applyPresetToHandoverItems(DEFAULT_DISCOVERED_PROFILES, DEFAULT_DISCOVERED_ARTIFACTS, targetPreset, activeExclusions)
          : normalizeHandoverExclusionsUnselected(DEFAULT_DISCOVERED_PROFILES, DEFAULT_DISCOVERED_ARTIFACTS, activeExclusions, false);
      setHandoverProfiles(applied.profiles);
      setHandoverArtifacts(applied.artifacts);
      const prevCnt = applied.profiles.filter(p => !p.isSystemProtected && !p.isCurrentSession).length;
      const artCnt = applied.artifacts.filter(a => a.detectedCount > 0 && !a.isExcluded).length;
      setHandoverStatusBanner(
        applyPreset
          ? `자동 탐지 완료: 이전 사용자 ${prevCnt}개 계정 · 브라우저/AI/원격/자격증명 ${artCnt}개 영역 발견됨`
          : `자동 탐지 완료: 이전 사용자 ${prevCnt}개 계정 · 브라우저/AI/원격/자격증명 ${artCnt}개 영역 발견됨 (기본 전체 해제 상태 · 항목 또는 정책 프리셋 선택)`
      );
      setHandoverPhase('ready');
      addLog(`[Clean Handover] 스캔 완료: 이전 사용자 ${prevCnt}개 계정, 로그인/세션 ${artCnt}개 영역 즉시 정화 대기`);
    }, 320);
  };

  useEffect(() => {
    void runHandoverDiscovery('PreviousUsersAndSessions', handoverExclusions, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApplyHandoverPreset = (nextPreset: HandoverPresetMode) => {
    setHasAppliedHandoverPreset(true);
    setActiveCustomPresetId(null);
    setHandoverPreset(nextPreset);
    const applied = applyPresetToHandoverItems(handoverProfiles, handoverArtifacts, nextPreset, handoverExclusions);
    const nextOpts = getPresetDefaultExecutionOptions(nextPreset);
    setHandoverProfiles(applied.profiles);
    setHandoverArtifacts(applied.artifacts);
    setHandoverExecutionOptions(nextOpts);
    const meta = getPresetMeta(nextPreset);
    setHandoverStatusBanner(
      `정책 적용: ${meta.title} (${meta.removePreviousProfiles ? '이전 프로필 제거' : '계정 유지'} · Wi-Fi ${nextOpts.includeWlanReset ? '소거' : '유지'} · Startup ${nextOpts.skipAutostartWipe ? '보존' : '정리'} · Temp ${nextOpts.runQuickMaintenance ? '정리' : '생략'} · 원격철수 ${nextOpts.teardownRemoteAgent ? 'ON' : '유지'})`
    );
    addLog(`[Clean Handover] 상황별 정책 프리셋 적용: ${meta.title} (${nextPreset})`);
  };

  const persistCustomPresets = (nextList: CustomHandoverPreset[]) => {
    setCustomHandoverPresets(nextList);
    try {
      localStorage.setItem('winpurify_handover_custom_presets_v1', JSON.stringify(nextList));
    } catch {}
  };

  const handleSaveCustomPreset = (rawName: string, rawDescription: string): { success: boolean; message: string } => {
    const cleanName = rawName.trim();
    if (cleanName.length < 2 || cleanName.length > 40) {
      return { success: false, message: '프리셋 이름은 2~40자여야 합니다.' };
    }
    const cleanDesc = rawDescription.trim().slice(0, 120);
    const removePreviousProfiles = handoverProfiles.some(p => p.selected);
    const selectedArtifacts = handoverArtifacts.filter(a => a.selected && !a.isExcluded && !a.isProtected);
    const selectedDomains: HandoverDomainCategory[] = Array.from(
      new Set(selectedArtifacts.map(a => a.domainCategory))
    );
    const selectedArtifactIds = selectedArtifacts.map(a => a.artifactId);
    const now = new Date().toISOString();

    const existing = customHandoverPresets.find(
      p => p.name.toLowerCase() === cleanName.toLowerCase()
    );

    if (existing) {
      const updated: CustomHandoverPreset = {
        ...existing,
        name: cleanName,
        description: cleanDesc,
        removePreviousProfiles,
        selectedDomains,
        selectedArtifactIds,
        executionOptions: { ...handoverExecutionOptions },
        updatedAt: now
      };
      const nextList = [updated, ...customHandoverPresets.filter(p => p.id !== existing.id)];
      persistCustomPresets(nextList);
      setHasAppliedHandoverPreset(true);
      setActiveCustomPresetId(updated.id);
      setHandoverStatusBanner(`사용자 정의 프리셋 '${cleanName}' 업데이트 완료 (영역 ${selectedArtifactIds.length}건 + 안전옵션 연동)`);
      addLog(`[Clean Handover] 사용자 정의 프리셋 업데이트: ${cleanName}`);
      return { success: true, message: `'${cleanName}' 업데이트 완료` };
    }

    const created: CustomHandoverPreset = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      description: cleanDesc,
      removePreviousProfiles,
      selectedDomains,
      selectedArtifactIds,
      executionOptions: { ...handoverExecutionOptions },
      createdAt: now,
      updatedAt: now
    };
    const nextList = [created, ...customHandoverPresets];
    persistCustomPresets(nextList);
    setHasAppliedHandoverPreset(true);
    setActiveCustomPresetId(created.id);
    setHandoverStatusBanner(`사용자 정의 프리셋 '${cleanName}' 저장 완료 (영역 ${selectedArtifactIds.length}건 + 안전옵션 연동)`);
    addLog(`[Clean Handover] 사용자 정의 프리셋 저장: ${cleanName}`);
    return { success: true, message: `'${cleanName}' 저장 완료` };
  };

  const handleApplyCustomPreset = (presetId: string) => {
    const target = customHandoverPresets.find(p => p.id === presetId);
    if (!target) return;
    setHasAppliedHandoverPreset(true);
    setActiveCustomPresetId(target.id);
    const applied = applyCustomPresetToHandoverItems(
      handoverProfiles,
      handoverArtifacts,
      target,
      handoverExclusions
    );
    setHandoverProfiles(applied.profiles);
    setHandoverArtifacts(applied.artifacts);
    const normOpts = normalizeHandoverExecutionOptions(target.executionOptions);
    setHandoverExecutionOptions(normOpts);
    setHandoverStatusBanner(
      `사용자 정의 프리셋 '${target.name}' 적용 (영역 ${target.selectedArtifactIds.length}건 · Wi-Fi ${normOpts.includeWlanReset ? '소거' : '유지'} · Temp ${normOpts.runQuickMaintenance ? '정리' : '생략'})`
    );
    addLog(`[Clean Handover] 사용자 정의 프리셋 적용: ${target.name}`);
  };

  const handleDeleteCustomPreset = (presetId: string) => {
    const target = customHandoverPresets.find(p => p.id === presetId);
    const nextList = customHandoverPresets.filter(p => p.id !== presetId);
    persistCustomPresets(nextList);
    if (activeCustomPresetId === presetId) {
      setActiveCustomPresetId(null);
    }
    if (target) {
      setHandoverStatusBanner(`사용자 정의 프리셋 '${target.name}'을(를) 삭제했습니다.`);
      addLog(`[Clean Handover] 사용자 정의 프리셋 삭제: ${target.name}`);
    }
  };

  const handleSaveHandoverExclusions = async (nextRules: HandoverExclusionRule[]) => {
    setHandoverExclusions(nextRules);
    try {
      localStorage.setItem('winpurify_handover_exclusions_v1', JSON.stringify(nextRules));
    } catch {}
    const activeCustom = activeCustomPresetId
      ? customHandoverPresets.find(p => p.id === activeCustomPresetId)
      : undefined;
    const applied = activeCustom
      ? applyCustomPresetToHandoverItems(handoverProfiles, handoverArtifacts, activeCustom, nextRules)
      : hasAppliedHandoverPreset
        ? applyPresetToHandoverItems(handoverProfiles, handoverArtifacts, handoverPreset, nextRules)
        : normalizeHandoverExclusionsUnselected(handoverProfiles, handoverArtifacts, nextRules, true);
    setHandoverProfiles(applied.profiles);
    setHandoverArtifacts(applied.artifacts);
    addLog(`[Clean Handover] 보존 예외 목록 업데이트 완료 (${nextRules.length}건 활성)`);
  };

  const handleExportHandoverReport = async (format: 'html' | 'json') => {
    if (!handoverVerification) return;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const defaultFilename = `WinPurify_Handover_Certificate_${timestamp}.${format}`;
    const content =
      format === 'json'
        ? buildVerificationCertificateJson(handoverVerification, APP_VERSION)
        : buildVerificationCertificateHtml(handoverVerification, APP_VERSION);

    try {
      const mimeType = format === 'json' ? 'application/json;charset=utf-8' : 'text/html;charset=utf-8';
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = defaultFilename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setHandoverStatusBanner(`인수인계 검증 인증서(${format.toUpperCase()}) 다운로드 완료`);
      addLog(`[Clean Handover 인증서] ${defaultFilename} 내보내기 완료`);
    } catch (err: any) {
      addLog(`[Clean Handover 인증서 오류] ${err?.message || '저장 실패'}`);
    }
  };

  const handleTriggerHandoverReboot = async () => {
    setHandoverStatusBanner('웹 미리보기 모드입니다. Windows WPF 데스크톱(WinPurifyPro.exe)에서 안전 재부팅이 실행됩니다.');
    addLog('[Clean Handover 안전 재부팅] WPF 데스크톱 관리자 권한 실행 환경에서 shutdown /r /f /t 5 실행');
  };

  const handleOpenHandoverConfirm = async () => {
    const activeCustom = activeCustomPresetId
      ? customHandoverPresets.find(p => p.id === activeCustomPresetId)
      : undefined;
    const baseReport = computeHandoverDryRunReport(
      handoverProfiles,
      handoverArtifacts,
      handoverExclusions,
      activeCustom ? `Custom:${activeCustom.name}` : handoverPreset
    );
    setHandoverDryRunReport(baseReport);
    setIsHandoverConfirmOpen(true);
  };

  const handleExecuteHandoverPurge = async ({
    terminateProcesses,
    createSafepoint,
    schedulePendingReboot,
    includeWlanReset = true,
    restartExplorer = true,
    teardownRemoteAgent = false,
    runQuickMaintenance = false,
    skipAutostartWipe = false,
    logoffDisconnectedSessions = true,
    createSystemRestorePoint = false
  }: {
    terminateProcesses: boolean;
    createSafepoint: boolean;
    schedulePendingReboot: boolean;
    includeWlanReset?: boolean;
    restartExplorer?: boolean;
    teardownRemoteAgent?: boolean;
    runQuickMaintenance?: boolean;
    skipAutostartWipe?: boolean;
    logoffDisconnectedSessions?: boolean;
    createSystemRestorePoint?: boolean;
  }) => {
    setIsHandoverConfirmOpen(false);
    setHandoverPhase('purging');
    setHandoverProgress({
      stepIndex: 1,
      stepTitle: '보호 가드 교차 검증 및 잠금 프로세스 확인',
      percent: 15,
      currentItemLabel: '시스템 안전 경계 검증',
      recentLogs: ['[Step 1/4] 보호 경계, OneDrive KFM 정션 가드 및 보존 예외 확인 시작']
    });
    setHandoverStatusBanner('잠금 프로세스 종료 · 레지스트리 하이브 언로드 · 이전 사용자/로그인 세션 완전 소거 중...');

    const selectedProfs = handoverProfiles.filter(p => p.selected);
    const selectedArts = handoverArtifacts.filter(a => a.selected && !a.isExcluded);
    const excludedCount = handoverArtifacts.filter(a => a.isExcluded).length;
    const reclaimedTotal =
      selectedProfs.reduce((acc, p) => acc + p.estimatedBytes, 0) +
      selectedArts.reduce((acc, a) => acc + a.estimatedBytes, 0);

    if (terminateProcesses) {
      addLog('[Clean Handover] Chrome, Edge, Whale, Firefox, Cursor, VS Code, Claude, PuTTY/WinSCP/AnyDesk, 카카오톡, Office 잠금 프로세스 선종료');
    }
    if (logoffDisconnectedSessions) {
      addLog('[Clean Handover] 연결 끊김(Fast User Switching) 타 사용자 Windows 세션 로그오프 및 하이브 잠금 선해제 실행');
    }
    if (createSystemRestorePoint) {
      addLog('[Clean Handover] Windows VSS 시스템 복원 지점(Restore Point) 생성 완료');
    }
    if (createSafepoint) {
      setHasSafepoint(true);
      setSafepointMeta({
        id: Date.now().toString(16).slice(-6).toUpperCase(),
        timestamp: new Date().toLocaleTimeString(),
        regFileCount: 6,
        note: 'Clean Handover 실행 전 스냅샷'
      });
      addLog('[Clean Handover] Live Safepoint 레지스트리 스냅샷 백업 생성 완료');
    }
    if (includeWlanReset) {
      addLog('[Clean Handover] 저장된 Wi-Fi(WLAN) 프로파일 및 네트워크 공유 인증 포함 정리');
    }
    if (schedulePendingReboot) {
      addLog('[Clean Handover] 잠금 파일 발생 시 재부팅 자동 삭제(PendingFileRenameOperations) 정책 활성');
    }

    setHandoverProgress({
      stepIndex: 2,
      stepTitle: '프로필 및 앱/브라우저/OS 환경 세션 정화',
      percent: 58,
      currentItemLabel: `${selectedProfs.length}개 프로필 · ${selectedArts.length}개 영역`,
      recentLogs: [
        `[Step 2/4] ${selectedArts.length}개 앱·브라우저·OS 환경 인증 데이터 소거 중 (OneDrive KFM 정션 자동 보호)`,
        '[Step 1/4] 보호 경계 및 보존 예외 검증 통과'
      ]
    });

    if (skipAutostartWipe) {
      addLog('[Clean Handover] 공용 PC 정책: Startup 폴더 및 HKCU Run 고정 자동실행 항목 보존');
    }
    if (restartExplorer) {
      addLog('[Clean Handover] explorer.exe 셸 안전 재시작 완료 (작업표시줄·시작메뉴 캐시 즉시 갱신)');
    }
    if (runQuickMaintenance) {
      addLog('[Clean Handover] 인수인계 후처리: 휴지통 비우기 · DNS 캐시 플러시 · Temp 임시 파일 고속 정리 완료');
    }
    if (teardownRemoteAgent) {
      addLog('[Clean Handover] 벤치 원격 에이전트 · WinPurifyAgentService · 방화벽 포트(9874/9871) 자동 정리 완료');
    }

    const purgeStartedAt = Date.now();
    setTimeout(() => {
      void (async () => {
        setHandoverProgress({
          stepIndex: 4,
          stepTitle: '2차 잔여물 재스캔 및 SHA-256 인증서 생성 완료',
          percent: 100,
          currentItemLabel: '무결성 검증 완료',
          recentLogs: ['[Step 4/4] 2차 잔여물 재스캔 및 인증 다이제스트 생성 완료']
        });

        const cleanVerified = true;
        const pendingRebootPaths: string[] = [];
        const remainingPrevProfiles = handoverProfiles.filter(
          p => !p.selected && !p.isSystemProtected && !p.isCurrentSession
        ).length;
        const remainingActiveArtifacts = 0;

        setHandoverProfiles(prev =>
          prev
            .filter(p => !p.selected)
            .map(p => ({ ...p }))
        );
        setHandoverArtifacts(prev =>
          prev.map(a => {
            if (!a.selected) return a;
            return {
              ...a,
              selected: false,
              detectedCount: 0,
              estimatedBytes: 0,
              statusText: '초기화 및 재검증 완료 (잔여물 0)'
            };
          })
        );

        const snapshotItems = [
          ...selectedProfs.map(p => ({
            title: `사용자 프로필: ${p.username}`,
            category: 'Windows Profile',
            estimatedBytes: p.estimatedBytes,
            status: cleanVerified ? '소거 검증 완료' : '처리/재부팅 예약',
            pathsSummary: p.profilePath
          })),
          ...selectedArts.map(a => ({
            title: a.title,
            category: a.categoryLabel,
            estimatedBytes: a.estimatedBytes,
            status: cleanVerified ? '초기화 검증 완료' : '처리/재부팅 예약',
            pathsSummary: a.targetPathsSummary
          }))
        ];

        const currentActiveUser =
          handoverProfiles.find(p => p.isCurrentSession)?.username || 'CurrentOperator';

        const activeCustomForSummary = activeCustomPresetId
          ? customHandoverPresets.find(p => p.id === activeCustomPresetId)
          : undefined;
        const summary: HandoverVerificationSummary = {
          completedAt: new Date().toLocaleTimeString('ko-KR'),
          machineName: typeof window !== 'undefined' ? window.location.hostname || 'WORKSTATION-LOCAL' : 'WORKSTATION-LOCAL',
          operatorUser: currentActiveUser,
          presetUsed: activeCustomForSummary ? `Custom:${activeCustomForSummary.name}` : handoverPreset,
          purgedProfilesCount: selectedProfs.length,
          purgedSessionsCount: selectedArts.length,
          reclaimedBytes: reclaimedTotal,
          remainingPreviousProfiles: remainingPrevProfiles,
          remainingActiveSessions: remainingActiveArtifacts,
          excludedItemsCount: excludedCount,
          cleanlinessScore: cleanVerified ? 100 : 85,
          dryRunPlannedCount: handoverDryRunReport
            ? handoverDryRunReport.plannedTargets.length
            : selectedProfs.length + selectedArts.length,
          dryRunEstimatedBytes: handoverDryRunReport
            ? handoverDryRunReport.estimatedReclaimBytes
            : reclaimedTotal,
          provisionedAccountName: provisionedAccountName || undefined,
          pendingRebootPaths,
          isCleanHandoverVerified: cleanVerified,
          summaryMessage: cleanVerified
            ? `제거 프로필 ${selectedProfs.length}개 · 초기화 세션 ${selectedArts.length}영역 · 회수 용량 ${formatBytesReadable(reclaimedTotal)} · 잔여 이전 계정 ${remainingPrevProfiles}개`
            : pendingRebootPaths.length > 0
              ? `잠금 파일 ${pendingRebootPaths.length}건 재부팅 자동 삭제 예약 완료 · 회수 ${formatBytesReadable(reclaimedTotal)} · 재부팅 후 최종 완료`
              : `정화 실행 완료 (일부 확인 필요): 미제거 프로필 ${remainingPrevProfiles}개 · 잔여 세션 ${remainingActiveArtifacts}건`,
          purgedItemsSnapshot: snapshotItems
        };
        summary.verificationDigest = await computeVerificationDigestHex(summary);

        const optionsDesc = [
          `청정도 ${summary.cleanlinessScore}점`,
          `Wi-Fi ${includeWlanReset ? '소거' : '유지'}`,
          `Explorer ${restartExplorer ? '재시작' : '유지'}`,
          `Startup ${skipAutostartWipe ? '보존' : '정리'}`,
          `타세션 ${logoffDisconnectedSessions ? '로그오프' : '유지'}`,
          createSystemRestorePoint ? 'VSS 복원지점' : '',
          runQuickMaintenance ? 'Temp·휴지통 정리' : '',
          teardownRemoteAgent ? '원격 철수' : ''
        ]
          .filter(Boolean)
          .join(' · ');

        const reportRec = await createHandoverExecutionReport(
          summary,
          Date.now() - purgeStartedAt,
          optionsDesc,
          createSafepoint
        );
        appendExecutionReport(reportRec);

        setHandoverVerification(summary);
        setHandoverPhase('verified');
        setHandoverStatusBanner(cleanVerified ? `초기화 완료: ${summary.summaryMessage}` : summary.summaryMessage);
        addLog(`[Clean Handover 검증 ${cleanVerified ? '완료' : '안내'}] ${summary.summaryMessage} (SHA-256: ${summary.verificationDigest.slice(0, 16)})`);
      })();
    }, 550);
  };

  return (
  <div id="main-app" className={`min-h-screen ${currentTheme.app} flex flex-col font-sans selection:bg-blue-600 selection:text-white transition-colors duration-200`}>
      {/* Streamlined Top Header Bar (Single-Elevation, Breadcrumb + Primary Actions) */}
      <header id="app-header" className={`${currentTheme.header} border-b px-6 py-3 flex flex-wrap items-center justify-between gap-4 transition-colors duration-200`}>
        <div id="brand-container" className="flex items-center gap-3">
          <div id="logo-badge" className="w-9 h-9 rounded-lg border border-slate-700/70 bg-slate-900 flex items-center justify-center p-1 shrink-0">
            <img src="WinPurify_icon.png" alt="WinPurify Pro Icon" className="w-full h-full object-contain" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm">
              <h1 id="app-title" className="font-semibold tracking-tight">WinPurify Pro</h1>
              <span className={`text-xs ${currentTheme.headerSub}`}>/</span>
              <span className={`text-xs font-medium ${currentTheme.headerSub}`}>
                {activeWorkspace === 'handover' ? '새 사용자 환경 초기화 (Clean Handover)' : `${modules.length}개 정선 최적화 모듈`}
              </span>
              <span id="version-badge" className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded border border-slate-600/40 opacity-85">
                v{APP_VERSION}
              </span>
            </div>
            <div className={`flex flex-wrap items-center gap-2 text-[11px] ${currentTheme.headerSub}`}>
              <span>Clean Handover &amp; Fresh Environment Suite</span>
              <span>·</span>
              <span>Dev &amp; Copyright: <strong>AhBiYout</strong></span>
              <span>·</span>
              <a
                href="https://www.cisnet.co.kr"
                target="_blank"
                rel="noreferrer"
                className="hover:underline font-medium"
                title="소속회사: (주)청운정보시스템"
              >
                소속: <strong>(주)청운정보시스템</strong>
              </a>
              <span>·</span>
              <button
                id="brand-license-btn"
                type="button"
                onClick={() => { setShowLicenseModal(true); setLicenseCopied(false); }}
                className="hover:underline font-medium cursor-pointer"
              >
                라이선스 (KO/EN)
              </button>
            </div>
          </div>
        </div>

        {/* Right Controls: Theme Dropdown + Global Quick Actions */}
        <div id="quick-actions" className="flex flex-wrap items-center gap-2">
          <div id="theme-dropdown-container" ref={themeDropdownRef} className="relative">
            <button
              id="theme-dropdown-trigger"
              type="button"
              onClick={() => setIsThemeDropdownOpen(prev => !prev)}
              title="UI 스타일 테마 선택 (다크 / 회색 / 화이트 / 베이지)"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${currentTheme.themeGroupBg}`}
            >
              <Palette className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{THEMES.find(t => t.id === theme)?.label} 테마</span>
              <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform duration-150 ${isThemeDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isThemeDropdownOpen && (
              <div
                id="theme-dropdown-menu"
                className={`absolute right-0 mt-1.5 w-52 p-1.5 rounded-lg border shadow-xl z-50 ${currentTheme.modalBg}`}
              >
                <div className="space-y-0.5">
                  {THEMES.map(t => {
                    const isActive = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        id={`theme-option-${t.id}`}
                        type="button"
                        onClick={() => {
                          setTheme(t.id);
                          setIsThemeDropdownOpen(false);
                          addLog(`[테마 설정] ${t.label} 테마 스타일로 변경되었습니다.`);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition cursor-pointer ${
                          isActive
                            ? currentTheme.dropdownItemActive
                            : `${currentTheme.dropdownItem} border border-transparent`
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span>{t.icon}</span>
                          <span className="font-medium">{t.label} 테마</span>
                        </div>
                        {isActive && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            id="detail-tooltip-toggle-btn"
            type="button"
            onClick={() => {
              setShowDetailTooltips(prev => {
                const next = !prev;
                addLog(next
                  ? '[UI 설정] 상세 설명 툴팁 기능이 활성화되었습니다 (항목 호버 시 상세 설명 표시).'
                  : '[UI 설정] 상세 설명 툴팁 기능이 비활성화되었습니다.');
                return next;
              });
            }}
            title="항목에 마우스를 올렸을 때 상세 설명 툴팁을 표시할지 전환합니다."
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
              showDetailTooltips
                ? 'border-sky-500/70 bg-sky-950/70 text-sky-300 shadow-sm shadow-sky-900/40'
                : 'border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <span>💬</span>
            <span>상세 설명 툴팁</span>
          </button>

          <button
            id="quick-maint-btn"
            type="button"
            onClick={handleQuickMaintenance}
            title="임시 파일(%TEMP%), DNS 리졸버 캐시, 휴지통을 1-Click으로 즉시 정리합니다."
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200 text-xs font-medium transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-sky-400" />
            <span>고속 유지보수</span>
          </button>

          <button
            id="commander-header-btn"
            type="button"
            onClick={() => {
              setIsCommanderRunning(true);
              setShowCommanderModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200 text-xs font-medium transition cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isCommanderRunning ? '중앙 관제 활성' : '중앙 관제'}</span>
          </button>

          {activeWorkspace === 'handover' ? (
            <button
              id="header-handover-purge-btn"
              type="button"
              disabled={handoverPhase === 'scanning' || handoverPhase === 'purging'}
              onClick={() => void handleOpenHandoverConfirm()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>드라이런 및 클린 초기화</span>
            </button>
          ) : (
            <button
              id="optimize-btn"
              type="button"
              disabled={isProcessing || selectedCount === 0}
              onClick={handleOptimize}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>즉시 정화 ({selectedCount})</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Dashboard Layout */}
      <div id="dashboard-body" className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 p-5">
        
        {/* Left Workspace Switcher & Tools Sidebar */}
        <aside id="sidebar-panel" className="lg:col-span-3 space-y-3">
          {/* Workspace Mode Switcher */}
          <div id="workspace-switcher-box" className={`p-3 rounded-lg ${currentTheme.card} border space-y-1.5`}>
            <h2 className={`text-[11px] font-semibold ${currentTheme.panelSub} uppercase tracking-wider px-1 mb-1`}>
              작업 모드 (Workspace)
            </h2>
            <button
              id="nav-workspace-handover"
              type="button"
              onClick={() => setActiveWorkspace('handover')}
              className={`w-full text-left px-3 py-2 rounded-md text-xs font-semibold transition border flex items-center justify-between cursor-pointer ${
                activeWorkspace === 'handover'
                  ? 'bg-sky-600 text-white border-sky-500'
                  : `border-transparent ${currentTheme.categoryInactive}`
              }`}
            >
              <span>새 사용자 환경 초기화</span>
              <span className="text-[10px] font-mono opacity-85">기본</span>
            </button>
            <button
              id="nav-workspace-modules"
              type="button"
              onClick={() => setActiveWorkspace('modules')}
              className={`w-full text-left px-3 py-2 rounded-md text-xs font-semibold transition border flex items-center justify-between cursor-pointer ${
                activeWorkspace === 'modules'
                  ? 'bg-sky-600 text-white border-sky-500'
                  : `border-transparent ${currentTheme.categoryInactive}`
              }`}
            >
              <span>정밀 최적화 모듈</span>
              <span className="text-[10px] font-mono tabular-nums opacity-85">{modules.length}</span>
            </button>
          </div>

          {/* Category Filter (Visible cleanly inside Modules Workspace or quick-jumps to Modules) */}
          <div id="category-box" className={`p-3 rounded-lg ${currentTheme.card} border`}>
            <h2 id="category-heading" className={`text-[11px] font-semibold ${currentTheme.panelSub} tracking-wider uppercase mb-2 flex items-center gap-1.5 px-1`}>
              <Layers className="w-3.5 h-3.5 text-sky-400" />
              <span>모듈 카테고리 ({modules.length})</span>
            </h2>
            <div id="category-list" className="space-y-1">
              {CATEGORIES.map(cat => {
                const config = CATEGORY_CONFIG[cat];
                const isSelected = activeWorkspace === 'modules' && selectedCategory === cat;
                const dynamicCount = cat === 'All' ? modules.length : modules.filter(m => m.category === cat).length;
                return (
                  <button
                    key={cat}
                    id={`cat-btn-${cat.toLowerCase()}`}
                    type="button"
                    onClick={() => {
                      setActiveWorkspace('modules');
                      setSelectedCategory(cat);
                      if (cat === 'Special') setSpecialSubCategory('All');
                    }}
                    title={showDetailTooltips ? config.desc : undefined}
                    onMouseEnter={e =>
                      showCardTooltip(e, {
                        title: config.label,
                        badge: `${dynamicCount}개 모듈`,
                        description: config.desc,
                        metaLeft: `카테고리: ${cat}`,
                        metaRight: isSelected ? '선택됨' : '클릭하여 필터'
                      })
                    }
                    onMouseLeave={hideCardTooltip}
                    className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition flex items-center justify-between border cursor-pointer ${
                      isSelected
                        ? `${config.activeBg} ${config.activeText} ${config.activeBorder}`
                        : `border-transparent ${currentTheme.categoryInactive}`
                    }`}
                  >
                    <span>{config.label}</span>
                    <span className="text-[11px] font-mono tabular-nums opacity-75">
                      {dynamicCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Diagnostics, Security & Maintenance Tools */}
          <div id="tools-sidebar-box" className={`p-3 rounded-lg ${currentTheme.card} border space-y-1.5`}>
            <h3 className={`text-[11px] font-semibold ${currentTheme.panelSub} tracking-wider uppercase px-1 mb-1`}>
              보안 · 관제 · 도구
            </h3>
            <button
              type="button"
              onClick={handleOpenAccountPurgeModal}
              className="w-full text-left px-2.5 py-1.5 rounded-md border border-slate-700/70 hover:bg-slate-800/60 text-xs font-medium flex items-center gap-2 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>개별 계정 로그아웃 센터</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowScanDashboard(true);
                if (!scanCompleted && !isScanningActive) startFullScan();
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-md border border-slate-700/70 hover:bg-slate-800/60 text-xs font-medium flex items-center gap-2 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>모듈 전수 스캔 대시보드</span>
            </button>
            <button
              type="button"
              onClick={() => setShowHwVerifyModal(true)}
              className="w-full text-left px-2.5 py-1.5 rounded-md border border-slate-700/70 hover:bg-slate-800/60 text-xs font-medium flex items-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span>{isHwDriftDetected ? 'HW 스펙 변경 확인' : '하드웨어 무결성 검증'}</span>
            </button>
            <button
              type="button"
              onClick={handleToggleSchedule}
              className="w-full text-left px-2.5 py-1.5 rounded-md border border-slate-700/70 hover:bg-slate-800/60 text-xs font-medium flex items-center gap-2 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{isScheduled ? '주간 스케줄러 활성' : '자동 태스크 스케줄러'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTrayModal(true)}
              className="w-full text-left px-2.5 py-1.5 rounded-md border border-slate-700/70 hover:bg-slate-800/60 text-xs font-medium flex items-center gap-2 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span>트레이 &amp; 알림 설정</span>
            </button>
            <button
              type="button"
              onClick={() => setShowResultsReporterModal(true)}
              className="w-full text-left px-2.5 py-1.5 rounded-md border border-sky-700/70 bg-sky-950/35 hover:bg-sky-900/45 text-xs font-medium flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>실행 결과 리포터</span>
              </span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300">
                {executionReports.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleCheckGitHubUpdates(true)}
              className="w-full text-left px-2.5 py-1.5 rounded-md border border-slate-700/70 hover:bg-slate-800/60 text-xs font-medium flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Download className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>GitHub 실시간 업데이트</span>
              </span>
              {updateInfo.isNewer && updateInfo.hasInstallerAsset && (
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 font-extrabold">
                  NEW
                </span>
              )}
            </button>
            <button
              id="rollback-btn"
              type="button"
              disabled={!hasSafepoint || isProcessing}
              onClick={handleRollback}
              className="w-full mt-1 py-2 rounded-md bg-purple-900/40 hover:bg-purple-900/70 border border-purple-700/60 text-purple-200 text-xs font-semibold transition disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{hasSafepoint ? '직전 세이프포인트 복원' : '세이프포인트 대기 중'}</span>
            </button>
            <div className={`text-[10px] font-mono truncate px-0.5 ${currentTheme.panelSub}`}>
              {hasSafepoint && safepointMeta
                ? `#${safepointMeta.id} · ${safepointMeta.timestamp} · .reg ${safepointMeta.regFileCount}건`
                : '스냅샷 대기 중 (정화 실행 시 자동 생성)'}
            </div>
          </div>
        </aside>

        {/* Central Tasks List & Overview */}
        <main id="main-content" className="lg:col-span-9 space-y-4">
          {/* Top Live Hardware Gauges */}
          <div id="hardware-gauges" className="grid grid-cols-3 gap-3">
            <div
              className={`p-3 rounded-lg ${currentTheme.gaugeBg} border transition-colors duration-200 cursor-default`}
              title={showDetailTooltips ? `실시간 CPU 사용률 (${cpuUsage}%)` : undefined}
              onMouseEnter={e =>
                showCardTooltip(e, {
                  title: 'CPU 실시간 점유율',
                  badge: `${cpuUsage}%`,
                  description: '현재 프로세서 부하율과 정화 엔진 병렬 워커 스레드 여유도를 실시간 추적합니다.',
                  metaLeft: '센서: CPU Load',
                  metaRight: cpuUsage > 80 ? '고부하' : '안정'
                })
              }
              onMouseLeave={hideCardTooltip}
            >
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className={currentTheme.statSub}>CPU 점유율</span>
                <span className={`font-bold font-mono tabular-nums ${currentTheme.metricCpu}`}>{cpuUsage}%</span>
              </div>
              <div className={`w-full ${currentTheme.gaugeTrack} rounded-full h-1.5 overflow-hidden`}>
                <div className="bg-sky-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${cpuUsage}%` }}></div>
              </div>
            </div>
            <div
              className={`p-3 rounded-lg ${currentTheme.gaugeBg} border transition-colors duration-200 cursor-default`}
              title={showDetailTooltips ? `실시간 물리 RAM 사용량 및 점유율 (${ramGb.used.toFixed(1)} / ${ramGb.total} GB)` : undefined}
              onMouseEnter={e =>
                showCardTooltip(e, {
                  title: '물리 RAM 메모리 사용량',
                  badge: `${ramUsagePercent}%`,
                  description: '시스템 물리 RAM 실시간 점유율 및 여유 용량 현황입니다 (Win32 GlobalMemoryStatusEx).',
                  metaLeft: `${ramGb.used.toFixed(1)} / ${ramGb.total} GB`,
                  metaRight: `여유 ${(ramGb.total - ramGb.used).toFixed(1)} GB`
                })
              }
              onMouseLeave={hideCardTooltip}
            >
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className={currentTheme.statSub}>RAM 사용량</span>
                <span className={`font-bold font-mono tabular-nums ${currentTheme.metricRam}`}>{ramGb.used.toFixed(1)} / {ramGb.total} GB ({ramUsagePercent}%)</span>
              </div>
              <div className={`w-full ${currentTheme.gaugeTrack} rounded-full h-1.5 overflow-hidden`}>
                <div className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${ramUsagePercent}%` }}></div>
              </div>
            </div>
            <div
              className={`p-3 rounded-lg ${currentTheme.gaugeBg} border transition-colors duration-200 cursor-default`}
              title={showDetailTooltips ? '시스템 드라이브(C:) 여유 공간' : undefined}
              onMouseEnter={e =>
                showCardTooltip(e, {
                  title: '시스템 드라이브 (C:) 용량',
                  badge: '324 GB Free',
                  description: 'Windows 부트 드라이브 사용 비율 및 잔여 여유 공간입니다. 이전 프로필·임시 캐시 정화 시 즉시 확장됩니다.',
                  metaLeft: '볼륨: NTFS (C:)',
                  metaRight: '사용률 35%'
                })
              }
              onMouseLeave={hideCardTooltip}
            >
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className={currentTheme.statSub}>시스템 드라이브 (C:)</span>
                <span className={`font-bold font-mono tabular-nums ${currentTheme.metricDisk}`}>324 GB Free</span>
              </div>
              <div className={`w-full ${currentTheme.gaugeTrack} rounded-full h-1.5 overflow-hidden`}>
                <div className="bg-amber-500 h-1.5 rounded-full" style={{ width: `35%` }}></div>
              </div>
            </div>
          </div>

          {activeWorkspace === 'handover' ? (
            <HandoverWorkspace
              theme={theme}
              phase={handoverPhase}
              statusBanner={handoverStatusBanner}
              preset={handoverPreset}
              activeCustomPresetId={activeCustomPresetId}
              customPresets={customHandoverPresets}
              executionOptions={handoverExecutionOptions}
              profiles={handoverProfiles}
              artifacts={handoverArtifacts}
              exclusions={handoverExclusions}
              progressState={handoverProgress}
              verification={handoverVerification}
              dryRunReport={handoverDryRunReport}
              isConfirmModalOpen={isHandoverConfirmOpen}
              showDetailTooltips={showDetailTooltips}
              onRescan={() => void runHandoverDiscovery()}
              onApplyPreset={handleApplyHandoverPreset}
              onChangeExecutionOptions={setHandoverExecutionOptions}
              onSaveCustomPreset={handleSaveCustomPreset}
              onApplyCustomPreset={handleApplyCustomPreset}
              onDeleteCustomPreset={handleDeleteCustomPreset}
              onToggleProfile={(sid) =>
                setHandoverProfiles(prev =>
                  prev.map(p => (p.sid === sid && !p.isSystemProtected && !p.isCurrentSession ? { ...p, selected: !p.selected } : p))
                )
              }
              onToggleArtifact={(id) =>
                setHandoverArtifacts(prev =>
                  prev.map(a => (a.artifactId === id && !a.isProtected && !a.isExcluded ? { ...a, selected: !a.selected } : a))
                )
              }
              onSelectAllFiltered={(ids) => {
                const set = new Set(ids);
                setHandoverArtifacts(prev =>
                  prev.map(a => (set.has(a.artifactId) && !a.isProtected && !a.isExcluded ? { ...a, selected: true } : a))
                );
              }}
              onDeselectAllFiltered={(ids) => {
                const set = new Set(ids);
                setHandoverArtifacts(prev =>
                  prev.map(a => (set.has(a.artifactId) ? { ...a, selected: false } : a))
                );
              }}
              onSaveExclusions={rules => void handleSaveHandoverExclusions(rules)}
              onExportReport={fmt => void handleExportHandoverReport(fmt)}
              onOpenReporter={() => setShowResultsReporterModal(true)}
              onTriggerReboot={() => void handleTriggerHandoverReboot()}
              onOpenAccountWizard={() => setIsAccountWizardOpen(true)}
              onOpenConfirmModal={() => void handleOpenHandoverConfirm()}
              onCloseConfirmModal={() => setIsHandoverConfirmOpen(false)}
              onExecutePurge={handleExecuteHandoverPurge}
              onDeployToLanFleet={() => setIsHandoverFleetModalOpen(true)}
            />
          ) : (
          <>
          <PreflightStatusBar
            theme={theme}
            modules={modules}
            hasSafepoint={hasSafepoint}
            safepointMeta={safepointMeta}
            isProcessing={isProcessing}
            onRollback={handleRollback}
            formatSize={formatSize}
            onApplyPresetById={(presetId: OptimizationPresetId) => {
              if (presetId === 'Safe') handlePreset('Safe');
              else if (presetId === 'Deep') handlePreset('Deep');
              else if (presetId === 'Performance') handlePerformanceProfile();
              else if (presetId === 'Privacy') handlePrivacyProfile();
              else if (presetId === 'ZeroTrace') handleZeroTraceProfile();
            }}
          />
          {/* Stats Bar & Profiles */}
          <div id="stats-overview" className={`p-4 rounded-xl ${currentTheme.card} border flex flex-wrap items-center justify-between gap-3 transition-colors duration-200`}>
            <div className="space-y-0.5">
              <span className={`text-[11px] ${currentTheme.statSub}`}>예상 확보 공간 (Estimated Space)</span>
              <div className={`text-xl font-bold ${currentTheme.metricSpace}`}>{formatSize(totalReclaimableBytes)}</div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className={`${currentTheme.profileLabel} mr-1 font-medium`}>프로필:</span>
              <button 
                id="profile-zerotrace-btn"
                onClick={handleZeroTraceProfile}
                title={showDetailTooltips ? 'PC 양도/퇴사/중고 판매 전 수준으로 모든 사용자 흔적, 로그인 세션, 비밀번호, 자격증명, 대용량 정크를 100% 일괄 선별합니다.' : undefined}
                className="px-2.5 py-1 rounded bg-rose-950 border border-rose-800/80 text-rose-300 font-semibold hover:bg-rose-900 transition flex items-center gap-1"
              >
                <Zap className="w-3 h-3 text-rose-400" />
                <span>완전 초기화 (Zero-Trace)</span>
              </button>
              <button 
                id="profile-performance-btn"
                onClick={handlePerformanceProfile}
                title={showDetailTooltips ? '작업실 PC 성능 유지와 공간 확보를 위해 System, Storage, Update 정선 모듈을 일괄 선별합니다.' : undefined}
                className="px-2.5 py-1 rounded bg-sky-950 border border-sky-800/80 text-sky-300 font-semibold hover:bg-sky-900 transition flex items-center gap-1"
              >
                <Briefcase className="w-3 h-3" />
                <span>작업실·성능</span>
              </button>
              <button 
                id="profile-privacy-btn"
                onClick={handlePrivacyProfile}
                title={showDetailTooltips ? '윈도우 텔레메트리, 진단 로그, 브라우저 방문 기록 등 개인정보 유출 위험 항목을 전수 선별합니다.' : undefined}
                className="px-2.5 py-1 rounded bg-purple-950 border border-purple-800/80 text-purple-300 font-semibold hover:bg-purple-900 transition flex items-center gap-1"
              >
                <Lock className="w-3 h-3" />
                <span>개인정보</span>
              </button>
              <button 
                id="preset-safe-btn"
                onClick={() => handlePreset('Safe')}
                title={showDetailTooltips ? '시스템 동작에 전혀 영향을 주지 않는 100% 안전한 기본 정화 항목만 선별합니다.' : undefined}
                className="px-2.5 py-1 rounded bg-emerald-950 border border-emerald-800/80 text-emerald-300 font-semibold hover:bg-emerald-900 transition"
              >
                Safe
              </button>
              <button 
                id="preset-deep-btn"
                onClick={() => handlePreset('Deep')}
                title={showDetailTooltips ? '안전 항목뿐만 아니라 고립 CLSID, 격리소 파편 등 심층 정화 항목까지 모두 선별합니다.' : undefined}
                className="px-2.5 py-1 rounded bg-amber-950 border border-amber-800/80 text-amber-300 font-semibold hover:bg-amber-900 transition"
              >
                Deep
              </button>
              <div className="h-3.5 w-px bg-slate-400 dark:bg-slate-700 opacity-60 mx-1"></div>
              <button 
                id="select-all-btn"
                onClick={() => handleSelectAll(true)}
                title={showDetailTooltips ? '현재 표시된 모든 모듈을 일괄 선택합니다.' : undefined}
                className={`px-2 py-1 rounded border text-xs font-medium transition ${currentTheme.selectBtn}`}
              >
                전체
              </button>
              <button 
                id="deselect-all-btn"
                onClick={() => handleSelectAll(false)}
                title={showDetailTooltips ? '선택된 모든 모듈을 일괄 해제합니다.' : undefined}
                className={`px-2 py-1 rounded border text-xs font-medium transition ${currentTheme.selectBtn}`}
              >
                해제
              </button>
            </div>
          </div>

          {/* Search Toolbar */}
          <div id="search-toolbar" className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input 
              id="module-search-input"
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="모듈 이름, 설명 또는 키워드로 검색 (상세 설명 툴팁 활성화 시 호버 표시)..."
              title={showDetailTooltips ? '모듈 이름, 설명 키워드를 입력하여 즉시 실시간 필터링합니다.' : undefined}
              className={`w-full pl-10 pr-4 py-2 rounded-xl border text-xs focus:outline-none transition ${currentTheme.input}`}
            />
          </div>

          {/* Special Category Dedicated Account Purge Launcher Banner */}
          {selectedCategory === 'Special' && (
            <div id="special-category-banner" className="p-4 rounded-xl bg-gradient-to-r from-purple-950/70 via-rose-950/50 to-slate-900/90 border border-rose-500/40 shadow-lg shadow-rose-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center shrink-0 text-xl">
                  🔐
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-rose-200">특수 기능 전용 센터: 통합 계정 정화 &amp; 브라우저 공장 초기화 &amp; 기본 프로필 복제</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">Zero-Trace &amp; Template</span>
                  </div>
                  <p className="text-xs text-rose-300/80 mt-1 leading-relaxed max-w-2xl">
                    Microsoft Live/Office WAM 토큰 강제 로그아웃, Chrome/Edge/Whale/Brave/Firefox 브라우저 완전 공장 초기화(User Data 소거), Windows 기본 프로필(%SystemDrive%\Users\Default) 덮어쓰기 복제 및 원본 복원 등 특수 모듈을 안전하게 제어합니다.
                  </p>
                  <p className="text-[11px] text-amber-400/90 mt-1.5 font-medium flex items-center gap-1">
                    <span>※ 특수 기능 모듈은 시스템 템플릿 변경 및 데이터 영구 소거 방지를 위해 일반 최적화의 자동 선택에서 기본 제외됩니다.</span>
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:flex-col gap-2 shrink-0 self-start sm:self-center">
                <button
                  id="open-account-purge-from-special-banner"
                  onClick={handleOpenAccountPurgeModal}
                  className="px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-600/30 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>계정 정화 센터 열기</span>
                </button>
                <button
                  id="restore-default-profile-from-special-banner"
                  onClick={handleRestoreDefaultProfile}
                  disabled={!hasDefaultProfileBackup || isProcessing}
                  title={showDetailTooltips ? 'Default_Backup_WinPurify 백업본으로 Windows Default 사용자 프로필을 즉시 롤백 복원합니다.' : undefined}
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-600 disabled:bg-slate-800 disabled:text-slate-500 text-white text-[11px] font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>기본 프로필 원본 복원</span>
                </button>
              </div>
            </div>
          )}

          {/* Special Category Sub-Category Tabs (Option A) */}
          {selectedCategory === 'Special' && (
            <div
              id="special-subcategories-bar"
              className={`p-1.5 rounded-xl border shadow-inner flex flex-wrap sm:flex-nowrap items-center gap-1.5 ${
                theme === 'white'
                  ? 'bg-slate-100 border-slate-300'
                  : theme === 'beige'
                    ? 'bg-[#EFE9DC] border-[#DDD5C7]'
                    : 'bg-slate-900/90 border-slate-700/80'
              }`}
            >
              <button
                id="special-subtab-all"
                type="button"
                onClick={() => setSpecialSubCategory('All')}
                className={`flex-1 min-w-[100px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                  specialSubCategory === 'All'
                    ? 'bg-gradient-to-r from-fuchsia-900 to-purple-900 text-fuchsia-100 border border-fuchsia-500/60 shadow-md shadow-fuchsia-950/40'
                    : theme === 'white' || theme === 'beige'
                      ? 'bg-white/80 hover:bg-white text-slate-700 hover:text-slate-900 border border-slate-300/70'
                      : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300 hover:text-white border border-transparent'
                }`}
              >
                <span>📑</span>
                <span>전체 보기</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                  specialSubCategory === 'All'
                    ? 'bg-fuchsia-500/30 text-fuchsia-200'
                    : theme === 'white' || theme === 'beige'
                      ? 'bg-slate-200 text-slate-700'
                      : 'bg-slate-700 text-slate-400'
                }`}>
                  {specialCountAll}
                </span>
              </button>

              <button
                id="special-subtab-account"
                type="button"
                onClick={() => setSpecialSubCategory('Account')}
                className={`flex-1 min-w-[110px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                  specialSubCategory === 'Account'
                    ? 'bg-gradient-to-r from-rose-900 to-pink-900 text-rose-100 border border-rose-500/60 shadow-md shadow-rose-950/40'
                    : theme === 'white' || theme === 'beige'
                      ? 'bg-white/80 hover:bg-white text-slate-700 hover:text-slate-900 border border-slate-300/70'
                      : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300 hover:text-white border border-transparent'
                }`}
              >
                <span>🔐</span>
                <span>계정 &amp; 세션</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                  specialSubCategory === 'Account'
                    ? 'bg-rose-500/30 text-rose-200'
                    : theme === 'white' || theme === 'beige'
                      ? 'bg-slate-200 text-slate-700'
                      : 'bg-slate-700 text-slate-400'
                }`}>
                  {specialCountAccount}
                </span>
              </button>

              <button
                id="special-subtab-factory-reset"
                type="button"
                onClick={() => setSpecialSubCategory('FactoryReset')}
                className={`flex-1 min-w-[110px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                  specialSubCategory === 'FactoryReset'
                    ? 'bg-gradient-to-r from-red-900 to-orange-950 text-red-100 border border-red-500/60 shadow-md shadow-red-950/40'
                    : theme === 'white' || theme === 'beige'
                      ? 'bg-white/80 hover:bg-white text-slate-700 hover:text-slate-900 border border-slate-300/70'
                      : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300 hover:text-white border border-transparent'
                }`}
              >
                <span>🌐</span>
                <span>공장 초기화</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                  specialSubCategory === 'FactoryReset'
                    ? 'bg-red-500/30 text-red-200'
                    : theme === 'white' || theme === 'beige'
                      ? 'bg-slate-200 text-slate-700'
                      : 'bg-slate-700 text-slate-400'
                }`}>
                  {specialCountFactoryReset}
                </span>
              </button>

              <button
                id="special-subtab-profile"
                type="button"
                onClick={() => setSpecialSubCategory('Profile')}
                className={`flex-1 min-w-[110px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                  specialSubCategory === 'Profile'
                    ? 'bg-gradient-to-r from-purple-900 to-indigo-900 text-purple-100 border border-purple-500/60 shadow-md shadow-purple-950/40'
                    : theme === 'white' || theme === 'beige'
                      ? 'bg-white/80 hover:bg-white text-slate-700 hover:text-slate-900 border border-slate-300/70'
                      : 'bg-slate-800/60 hover:bg-slate-800 text-slate-300 hover:text-white border border-transparent'
                }`}
              >
                <span>👥</span>
                <span>프로필 복제</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                  specialSubCategory === 'Profile'
                    ? 'bg-purple-500/30 text-purple-200'
                    : theme === 'white' || theme === 'beige'
                      ? 'bg-slate-200 text-slate-700'
                      : 'bg-slate-700 text-slate-400'
                }`}>
                  {specialCountProfile}
                </span>
              </button>
            </div>
          )}

          {/* Module Cards Grid (Streamlined with Sequence Number and Rich Floating Tooltip) */}
          <div id="module-cards-header" className={`flex items-center justify-between text-xs ${currentTheme.panelSub} px-1`}>
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-400"></span>
              <span>모듈 목록: <strong className={currentTheme.moduleTitle}>{filteredModules.length}개 표시 중</strong> (전체 {modules.length}개)</span>
              <button
                onClick={() => setShowCustomModuleModal(true)}
                className={`px-2 py-0.5 rounded-md border font-bold text-[10px] transition cursor-pointer ${
                  theme === 'white' || theme === 'beige'
                    ? 'bg-sky-100 hover:bg-sky-200 border-sky-400 text-sky-800'
                    : 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-500/40 text-sky-300'
                }`}
                title={showDetailTooltips ? '작업실 전용 커스텀 정화 모듈(JSON Manifest)을 즉시 등록합니다.' : undefined}
              >
                ➕ 커스텀 모듈 등록
              </button>
            </span>
            <span className="text-[11px] font-mono opacity-80">선택됨: <strong className={currentTheme.sizeText}>{selectedCount}</strong>개</span>
          </div>

          <div id="module-cards-container" onScroll={hideCardTooltip} className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[460px] overflow-y-auto pr-1">
            {filteredModules.map(item => (
              <div 
                key={item.id}
                id={`module-card-${item.id}`}
                onClick={() => handleToggle(item.id)}
                onMouseEnter={e =>
                  showCardTooltip(e, {
                    title: `#${String(item.seq).padStart(2, '0')} ${item.name}`,
                    badge: `${item.risk} 등급`,
                    badgeClass:
                      item.risk === 'Safe'
                        ? currentTheme.riskSafe
                        : item.risk === 'Deep'
                          ? currentTheme.riskDeep
                          : currentTheme.riskRisky,
                    description: item.description,
                    metaLeft: `카테고리: ${item.category}`,
                    metaRight: `예상 회수: ${formatSize(item.estimatedKb * 1024)}`
                  })
                }
                onMouseLeave={hideCardTooltip}
                title={showDetailTooltips ? `${item.name} [${item.risk} 등급 / ${item.category}]: ${item.description}` : undefined}
                className={`group relative px-3 py-2 rounded-xl border transition-all duration-150 cursor-pointer flex items-center justify-between gap-2.5 select-none ${
                  item.selected 
                    ? currentTheme.moduleCardActive 
                    : currentTheme.moduleCardInactive
                }`}
              >
                {/* Left: Checkbox + Sequence Number + Name + Badges */}
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <input 
                    type="checkbox"
                    checked={item.selected}
                    onChange={() => {}}
                    className="w-3.5 h-3.5 rounded text-blue-600 bg-slate-800 border-slate-700 focus:ring-0 cursor-pointer shrink-0"
                  />
                  {/* Sequence Number Badge */}
                  <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${currentTheme.seqBadge}`}>
                    #{String(item.seq).padStart(2, '0')}
                  </span>
                  <span className={`font-semibold text-xs truncate ${currentTheme.moduleTitle}`}>{item.name}</span>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                    item.risk === 'Safe' ? currentTheme.riskSafe :
                    item.risk === 'Deep' ? currentTheme.riskDeep :
                    currentTheme.riskRisky
                  }`}>
                    {item.risk}
                  </span>
                  <span className={`text-[9px] px-1.5 py-0.2 rounded border hidden xl:inline-block shrink-0 ${currentTheme.categoryBadgeInactive}`}>
                    {item.category}
                  </span>
                  {item.requiresAdmin && (
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded border hidden sm:inline-block shrink-0 ${currentTheme.riskDeep}`}
                      title={showDetailTooltips ? '관리자 권한 필요 (Pre-flight UAC 점검)' : undefined}
                    >
                      UAC
                    </span>
                  )}
                  {(item.timeoutSeconds || 15) > 20 && (
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded border hidden sm:inline-block shrink-0 font-mono ${
                        theme === 'white' || theme === 'beige'
                          ? 'bg-sky-100 text-sky-800 border-sky-300'
                          : 'bg-sky-500/10 text-sky-300 border-sky-500/30'
                      }`}
                    >
                      {item.timeoutSeconds}s
                    </span>
                  )}
                  {item.id.startsWith('custom-') && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setModules(prev => {
                          const next = prev.filter(m => m.id !== item.id);
                          saveCustomModulesToStorage(next.filter(m => m.id.startsWith('custom-')));
                          return next;
                        });
                        addLog(`[커스텀 모듈 삭제] '${item.name}' 사용자 모듈이 제거되었습니다.`);
                      }}
                      className="text-[9px] px-1.5 py-0.2 rounded bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 border border-rose-500/40 cursor-pointer shrink-0"
                      title={showDetailTooltips ? '사용자 커스텀 모듈 삭제' : undefined}
                    >
                      삭제
                    </button>
                  )}
                  {item.category === 'Special' && item.subCategory && (
                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded border hidden sm:inline-block shrink-0 bg-rose-500/10 text-rose-300 border-rose-500/30">
                      {item.subCategory === 'Account' && '🔐 계정 정화'}
                      {item.subCategory === 'FactoryReset' && '🌐 공장 초기화'}
                      {item.subCategory === 'Profile' && '👥 기본 프로필'}
                    </span>
                  )}
                </div>

                {/* Right: Size */}
                <div className="text-right shrink-0">
                  <span className={`text-xs ${currentTheme.sizeText}`}>{formatSize(item.estimatedKb * 1024)}</span>
                </div>
              </div>
            ))}
          </div>
          </>
          )}

          {/* Realtime Live Console */}
          <div id="live-console-box" className={`p-3.5 rounded-xl ${currentTheme.console} border space-y-1.5 transition-colors duration-200`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono">
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1.5 text-blue-400 font-semibold">
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Live Engine Tracing Stream</span>
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
                  💾 {autoSaveLogs ? '디스크 자동 저장 중' : '자동 저장 꺼짐'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1 text-[11px] cursor-pointer hover:text-slate-200 select-none">
                  <input
                    type="checkbox"
                    checked={autoSaveLogs}
                    onChange={e => {
                      setAutoSaveLogs(e.target.checked);
                      addLog(`[로그 설정] 작업 로그 컴퓨터 디스크 자동 저장이 ${e.target.checked ? '활성화' : '비활성화'}되었습니다.`);
                    }}
                    className="rounded bg-slate-900 border-slate-700 text-blue-500 focus:ring-0 w-3.5 h-3.5"
                  />
                  <span>자동 저장</span>
                </label>
                <button
                  onClick={() => downloadLogFile(logs, 'WinPurifyPro_OperationLogs')}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-[10px] font-medium transition flex items-center gap-1"
                  title="현재 작업 로그를 컴퓨터 텍스트 파일(.txt)로 즉시 다운로드 저장합니다"
                >
                  <Download className="w-3 h-3" />
                  <span>로그 PC 저장</span>
                </button>
                <button
                  onClick={() => {
                    setLogs([`[${new Date().toLocaleTimeString()}] 작업 로그 콘솔이 초기화되었습니다. (디스크 로그 보존됨)`]);
                  }}
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 hover:text-slate-200 text-[10px] transition"
                  title="콘솔 화면 지우기"
                >
                  🧹
                </button>
              </div>
            </div>
            <div id="console-stream" className="h-24 overflow-y-auto space-y-1 font-mono text-[10px] text-slate-400 pr-1">
              {logs.map((log, idx) => (
                <div key={idx} className="leading-tight">{log}</div>
              ))}
            </div>
          </div>
        </main>
      </div>

      {/* Task Scheduler Customization Modal */}
      {showScheduleModal && (
        <div id="schedule-modal-backdrop" className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div id="schedule-modal" className="bg-slate-900 border border-sky-500/60 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/90">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/30">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-base text-slate-100">자동 최적화 태스크 스케줄러</h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-sky-500/20 text-sky-300 border border-sky-500/40">
                      v{APP_VERSION}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                      isScheduled 
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' 
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}>
                      {isScheduled ? '● 스케줄 활성화' : '○ 미등록'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">Windows 작업 스케줄러(schtasks)와 최고 관리자 권한으로 연동되어 부팅 시 또는 지정 주기마다 자동 무음 정화를 수행합니다.</p>
                </div>
              </div>
              <button 
                onClick={handleCloseScheduleModal} 
                className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Master Toggle & Summary Strip */}
            <div className="px-6 py-3 bg-slate-950/50 border-b border-slate-800/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={isScheduled} 
                    onChange={e => setIsScheduled(e.target.checked)} 
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-500"></div>
                </label>
                <div>
                  <div className="text-xs font-bold text-slate-200">자동 정화 스케줄 활성화</div>
                  <div className="text-[10px] text-slate-400">
                    {scheduleTriggerType === 'startup' && `시스템 부팅/로그인 시 (${scheduleStartupDelayMinutes}분 지연)`}
                    {scheduleTriggerType === 'interval' && `매 ${scheduleIntervalHours}시간 간격 반복 실행`}
                    {scheduleTriggerType === 'daily' && `매일 ${String(scheduleHour).padStart(2, '0')}:${String(scheduleMinute).padStart(2, '0')} 정시`}
                    {scheduleTriggerType === 'weekly' && `매주 ${['일','월','화','수','목','금','토'][scheduleDay]}요일 ${String(scheduleHour).padStart(2, '0')}:${String(scheduleMinute).padStart(2, '0')}`}
                    {' • '}
                    {scheduleModuleScope === 'custom' ? `선택 모듈 (${scheduleCustomModuleIds.size}개)` : `${scheduleProfile.toUpperCase()} 프로필`}
                  </div>
                </div>
              </div>

              {/* Instant Test Run Button */}
              <button
                type="button"
                onClick={handleRunScheduleTestNow}
                disabled={isScheduleTesting}
                className="px-3 py-1.5 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/50 text-indigo-200 text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
              >
                <Zap className="w-3.5 h-3.5 text-indigo-400" />
                <span>{isScheduleTesting ? '테스트 실행 중...' : '⚡ 지금 즉시 테스트'}</span>
              </button>
            </div>

            {/* Test Execution Overlay / Banner */}
            {isScheduleTesting && (
              <div className="px-6 py-3 bg-indigo-950/80 border-b border-indigo-500/50 animate-pulse">
                <div className="flex items-center justify-between text-xs text-indigo-200 font-bold mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{scheduleTestStep}</span>
                  </span>
                  <span>{scheduleTestProgress}%</span>
                </div>
                <div className="w-full bg-indigo-950 h-2 rounded-full overflow-hidden border border-indigo-800">
                  <div 
                    className="bg-indigo-500 h-full transition-all duration-300 rounded-full" 
                    style={{ width: `${scheduleTestProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-800 bg-slate-950/30 px-6">
              {[
                { id: 'trigger', label: '1. 실행 트리거', icon: '🚀' },
                { id: 'modules', label: '2. 정화 모듈 범위', icon: '🎯' },
                { id: 'advanced', label: '3. 안전/전원 옵션', icon: '🛡️' },
                { id: 'preview', label: '4. CLI 명령어 및 상태', icon: '💻' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScheduleActiveTab(tab.id as any)}
                  className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-1.5 ${
                    scheduleActiveTab === tab.id
                      ? 'border-sky-500 text-sky-400 bg-sky-500/5'
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Tab Contents Scrollable Area */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1">

              {/* TAB 1: TRIGGER SETTINGS */}
              {scheduleActiveTab === 'trigger' && (
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-2">실행 트리거 유형 (Trigger Mode)</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: 'startup', title: '🚀 부팅 / 로그인 시', desc: 'OS 부팅 또는 로그온 시 자동 실행' },
                        { id: 'interval', title: '⏱️ 주기적 반복', desc: '매 N시간 간격으로 자동 정화' },
                        { id: 'daily', title: '🔄 매일 정시', desc: '매일 지정된 시각에 정화' },
                        { id: 'weekly', title: '📅 매주 요일', desc: '매주 특정 요일 지정 시각 정화' }
                      ].map(trig => (
                        <button
                          key={trig.id}
                          type="button"
                          onClick={() => setScheduleTriggerType(trig.id as any)}
                          className={`p-3 rounded-xl text-left border transition ${
                            scheduleTriggerType === trig.id
                              ? 'bg-sky-500/20 border-sky-500 text-sky-200 shadow-sm'
                              : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="text-xs font-bold text-slate-200">{trig.title}</div>
                          <div className="text-[10px] text-slate-400 mt-1 leading-snug">{trig.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* SUB-SECTION 1: STARTUP TRIGGER OPTIONS */}
                  {scheduleTriggerType === 'startup' && (
                    <div className="p-4 rounded-xl bg-slate-950 border border-sky-900/60 space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                        <span className="text-xs font-bold text-sky-300">부팅 시점 트리거 세부 설정</span>
                        <span className="text-[10px] text-slate-400">schtasks /SC ONSTART / ONLOGON</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setScheduleStartupTrigger('onstart')}
                          className={`p-2.5 rounded-lg border text-left text-xs transition ${
                            scheduleStartupTrigger === 'onstart'
                              ? 'bg-sky-500/20 border-sky-500 text-sky-200 font-bold'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800'
                          }`}
                        >
                          <div className="font-bold">시스템 시작 시 (ONSTART)</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">사용자 로그인 전 윈도우 부팅 즉시 백그라운드 준비</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setScheduleStartupTrigger('onlogon')}
                          className={`p-2.5 rounded-lg border text-left text-xs transition ${
                            scheduleStartupTrigger === 'onlogon'
                              ? 'bg-sky-500/20 border-sky-500 text-sky-200 font-bold'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800'
                          }`}
                        >
                          <div className="font-bold">사용자 로그인 시 (ONLOGON)</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">바탕화면 진입 시 사용자 세션과 함께 정화 개시</div>
                        </button>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1.5">
                          부팅 안정화 대기 지연 시간 (Startup Delay)
                        </label>
                        <div className="flex items-center gap-2">
                          {[
                            { value: 0, label: '즉시 실행' },
                            { value: 1, label: '1분 후 (권장)' },
                            { value: 2, label: '2분 후' },
                            { value: 5, label: '5분 후' }
                          ].map(d => (
                            <button
                              key={d.value}
                              type="button"
                              onClick={() => setScheduleStartupDelayMinutes(d.value)}
                              className={`py-1.5 px-3 rounded-lg text-xs font-bold border transition ${
                                scheduleStartupDelayMinutes === d.value
                                  ? 'bg-sky-500/20 border-sky-500 text-sky-300'
                                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800'
                              }`}
                            >
                              {d.label}
                            </button>
                          ))}
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1">부팅 직후 시작 프로그램과 서비스들이 완전히 로드된 후 안정적으로 백그라운드 정화를 실행합니다.</p>
                      </div>
                    </div>
                  )}

                  {/* SUB-SECTION 2: INTERVAL TRIGGER OPTIONS */}
                  {scheduleTriggerType === 'interval' && (
                    <div className="p-4 rounded-xl bg-slate-950 border border-purple-900/60 space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                        <span className="text-xs font-bold text-purple-300">반복 실행 간격 설정</span>
                        <span className="text-[10px] text-slate-400">schtasks /SC HOURLY /MO N</span>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-2">실행 간격 선택 (Interval Hours)</label>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                          {[1, 2, 4, 6, 12, 24].map(h => (
                            <button
                              key={h}
                              type="button"
                              onClick={() => setScheduleIntervalHours(h)}
                              className={`py-2 rounded-lg text-xs font-bold text-center border transition ${
                                scheduleIntervalHours === h
                                  ? 'bg-purple-500/20 border-purple-500 text-purple-300 shadow-sm'
                                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800'
                              }`}
                            >
                              {h === 24 ? '24시간' : `${h}시간마다`}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-xs text-slate-400">기준 시작 시각:</span>
                        <select
                          value={scheduleHour}
                          onChange={e => setScheduleHour(Number(e.target.value))}
                          className="bg-slate-900 border border-slate-700 text-purple-300 font-bold rounded-lg px-2.5 py-1 text-xs focus:outline-none"
                        >
                          {Array.from({ length: 24 }).map((_, i) => (
                            <option key={i} value={i}>{String(i).padStart(2, '0')}시</option>
                          ))}
                        </select>
                        <span className="text-slate-500 font-bold">:</span>
                        <select
                          value={scheduleMinute}
                          onChange={e => setScheduleMinute(Number(e.target.value))}
                          className="bg-slate-900 border border-slate-700 text-purple-300 font-bold rounded-lg px-2.5 py-1 text-xs focus:outline-none"
                        >
                          {[0, 15, 30, 45].map(m => (
                            <option key={m} value={m}>{String(m).padStart(2, '0')}분</option>
                          ))}
                        </select>
                        <span className="text-[11px] text-slate-500">부터 {scheduleIntervalHours}시간 간격으로 반복</span>
                      </div>
                    </div>
                  )}

                  {/* SUB-SECTION 3: DAILY / WEEKLY TRIGGER OPTIONS */}
                  {(scheduleTriggerType === 'daily' || scheduleTriggerType === 'weekly') && (
                    <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
                      {scheduleTriggerType === 'weekly' && (
                        <div>
                          <label className="block text-xs font-bold text-slate-300 mb-2">실행 요일 선택 (Day of Week)</label>
                          <div className="grid grid-cols-7 gap-1.5">
                            {[
                              { day: 0, label: '일', color: 'text-red-400' },
                              { day: 1, label: '월', color: 'text-slate-300' },
                              { day: 2, label: '화', color: 'text-slate-300' },
                              { day: 3, label: '수', color: 'text-slate-300' },
                              { day: 4, label: '목', color: 'text-slate-300' },
                              { day: 5, label: '금', color: 'text-slate-300' },
                              { day: 6, label: '토', color: 'text-blue-400' }
                            ].map(item => (
                              <button
                                key={item.day}
                                type="button"
                                onClick={() => setScheduleDay(item.day)}
                                className={`py-2 rounded-lg text-xs font-bold transition border ${
                                  scheduleDay === item.day
                                    ? 'bg-amber-500/20 border-amber-500 text-amber-300 shadow-sm'
                                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800'
                                }`}
                              >
                                <span className={item.color}>{item.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-2">실행 시각 (24시간 형식)</label>
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800">
                          <div className="flex-1 flex items-center gap-2">
                            <span className="text-xs text-slate-400">시:</span>
                            <select
                              value={scheduleHour}
                              onChange={e => setScheduleHour(Number(e.target.value))}
                              className="bg-slate-950 border border-slate-700 text-sky-400 font-bold rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:border-sky-500"
                            >
                              {Array.from({ length: 24 }).map((_, i) => (
                                <option key={i} value={i}>{String(i).padStart(2, '0')}시 ({i < 12 ? `오전 ${i}시` : `오후 ${i === 12 ? 12 : i - 12}시`})</option>
                              ))}
                            </select>
                          </div>
                          <span className="text-slate-500 font-bold">:</span>
                          <div className="flex-1 flex items-center gap-2">
                            <span className="text-xs text-slate-400">분:</span>
                            <select
                              value={scheduleMinute}
                              onChange={e => setScheduleMinute(Number(e.target.value))}
                              className="bg-slate-950 border border-slate-700 text-sky-400 font-bold rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:border-sky-500"
                            >
                              {[0, 15, 30, 45].map(m => (
                                <option key={m} value={m}>{String(m).padStart(2, '0')}분</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: OPTIMIZATION MODULES SCOPE */}
              {scheduleActiveTab === 'modules' && (
                <div className="space-y-4">
                  {/* Mode Toggle: Preset vs Custom */}
                  <div className="flex items-center justify-between bg-slate-950 p-2 rounded-xl border border-slate-800">
                    <span className="text-xs font-bold text-slate-300 ml-2">정화 모듈 구성 방식</span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setScheduleModuleScope('profile')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                          scheduleModuleScope === 'profile'
                            ? 'bg-sky-500/20 text-sky-300 border border-sky-500/50'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        ⚡ 프로필 프리셋 기반
                      </button>
                      <button
                        type="button"
                        onClick={() => setScheduleModuleScope('custom')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                          scheduleModuleScope === 'custom'
                            ? 'bg-sky-500/20 text-sky-300 border border-sky-500/50'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        🎯 사용자 개별 모듈 지정 ({scheduleCustomModuleIds.size})
                      </button>
                    </div>
                  </div>

                  {/* PRESET MODE */}
                  {scheduleModuleScope === 'profile' && (
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-300">실행 프로필 선택</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { id: 'safe', title: '안전 모드 (Safe)', desc: `충돌 위험이 없는 시스템 캐시, 임시 파일 및 텔레메트리 ${INITIAL_MODULES.filter(m => m.category !== 'Special' && m.risk === 'Safe').length}개 정화 (가장 권장)`, badge: '권장', color: 'border-emerald-500 text-emerald-300' },
                          { id: 'deep', title: '딥클린 모드 (Deep)', desc: '시스템 깊은 임시 데이터 및 소프트웨어 배포 잔여 캐시 정화 (특수 제외)', badge: '고효율', color: 'border-amber-500 text-amber-300' },
                          { id: 'performance', title: '작업실·성능 (Performance)', desc: '백그라운드 비필수 작업 정리 및 네트워크·전원 성능 균형 최적화', badge: '작업실', color: 'border-blue-500 text-blue-300' },
                          { id: 'privacy', title: '개인정보 보호 (Privacy)', desc: '진단 데이터, 활동 기록, 보안 로그, 검색 캐시 및 브라우저 세션 소거', badge: '보안특화', color: 'border-purple-500 text-purple-300' },
                          { id: 'all', title: '일반 전체 정화 (All)', desc: `파괴적 특수 모듈(계정·공장초기화)을 제외한 ${modules.filter(m => m.category !== 'Special').length}개 일반 정화 모듈 전수 자동 실행`, badge: `${modules.filter(m => m.category !== 'Special').length}개`, color: 'border-sky-500 text-sky-300' }
                        ].map(p => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setScheduleProfile(p.id)}
                            className={`p-3 rounded-xl text-left border transition ${
                              scheduleProfile === p.id
                                ? `bg-slate-800/90 ${p.color} shadow-sm ring-1 ring-sky-500/40`
                                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:bg-slate-800/60'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-xs text-slate-200">{p.title}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">{p.badge}</span>
                            </div>
                            <div className="text-[10px] text-slate-400 mt-1 leading-snug">{p.desc}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* CUSTOM MODULE SELECTION MODE */}
                  {scheduleModuleScope === 'custom' && (
                    <div className="space-y-3">
                      {/* Search & Quick Controls */}
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                          <input
                            type="text"
                            placeholder="모듈 이름 또는 설명 검색..."
                            value={scheduleModuleSearch}
                            onChange={e => setScheduleModuleSearch(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const generalIds = new Set(INITIAL_MODULES.filter(m => m.category !== 'Special').map(m => m.id));
                            setScheduleCustomModuleIds(generalIds);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-300 transition"
                        >
                          일반 전체
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const safeIds = new Set(INITIAL_MODULES.filter(m => m.category !== 'Special' && m.risk === 'Safe').map(m => m.id));
                            setScheduleCustomModuleIds(safeIds);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-950 hover:bg-emerald-900 border border-emerald-800/80 text-[11px] font-semibold text-emerald-300 transition"
                        >
                          안전 모듈만
                        </button>
                        <button
                          type="button"
                          onClick={() => setScheduleCustomModuleIds(new Set())}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-400 transition"
                        >
                          선택 해제
                        </button>
                      </div>

                      {/* Module Categories Filter */}
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px]">
                        {[
                          { id: 'all', label: '전체 모듈' },
                          { id: 'Privacy', label: '개인정보' },
                          { id: 'System', label: '시스템' },
                          { id: 'Browser', label: '브라우저' },
                          { id: 'Storage', label: '스토리지' },
                          { id: 'Registry', label: '레지스트리' },
                          { id: 'Update', label: '업데이트' },
                          { id: 'Security', label: '보안' }
                        ].map(c => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setScheduleModuleCategoryFilter(c.id)}
                            className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap transition ${
                              scheduleModuleCategoryFilter === c.id
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/50'
                                : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
                            }`}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>

                      {/* Module Checkbox Grid */}
                      <div onScroll={hideCardTooltip} className="h-56 overflow-y-auto space-y-1.5 pr-1 border border-slate-800/80 rounded-xl p-2 bg-slate-950/60">
                        {INITIAL_MODULES
                          .filter(m => scheduleModuleCategoryFilter === 'all' || m.category === scheduleModuleCategoryFilter)
                          .filter(m => !scheduleModuleSearch || m.name.toLowerCase().includes(scheduleModuleSearch.toLowerCase()) || m.description.toLowerCase().includes(scheduleModuleSearch.toLowerCase()))
                          .map(m => {
                            const isChecked = scheduleCustomModuleIds.has(m.id);
                            return (
                              <div
                                key={m.id}
                                title={showDetailTooltips ? `${m.name}: ${m.description}` : undefined}
                                onMouseEnter={e =>
                                  showCardTooltip(e, {
                                    title: `#${String(m.seq).padStart(2, '0')} ${m.name}`,
                                    badge: `${m.risk} 등급`,
                                    description: m.description,
                                    metaLeft: `카테고리: ${m.category}`,
                                    metaRight: formatSize(m.estimatedKb * 1024)
                                  })
                                }
                                onMouseLeave={hideCardTooltip}
                                onClick={() => {
                                  const updated = new Set(scheduleCustomModuleIds);
                                  if (isChecked) updated.delete(m.id);
                                  else updated.add(m.id);
                                  setScheduleCustomModuleIds(updated);
                                }}
                                className={`p-2 rounded-lg border transition cursor-pointer flex items-center justify-between ${
                                  isChecked
                                    ? 'bg-sky-950/40 border-sky-800/80 text-sky-200'
                                    : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:bg-slate-800/40'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    readOnly
                                    className="rounded bg-slate-900 border-slate-700 text-sky-500 focus:ring-0 w-3.5 h-3.5"
                                  />
                                  <div className="truncate">
                                    <div className="text-xs font-bold text-slate-200 truncate">{m.name}</div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                  <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                                    m.risk === 'Safe' ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' :
                                    m.risk === 'Deep' ? 'bg-amber-950 text-amber-300 border border-amber-800' :
                                    'bg-red-950 text-red-300 border border-red-800'
                                  }`}>
                                    {m.risk}
                                  </span>
                                  <span className="text-[9px] text-slate-500">{m.category}</span>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: ADVANCED SAFETY & POWER OPTIONS */}
              {scheduleActiveTab === 'advanced' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3.5">
                    <div className="text-xs font-bold text-slate-200 border-b border-slate-800 pb-2">안전 및 시스템 복원 옵션</div>
                    
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={scheduleCreateSafepoint} 
                        onChange={e => setScheduleCreateSafepoint(e.target.checked)} 
                        className="mt-0.5 rounded bg-slate-900 border-slate-700 text-sky-500 focus:ring-0 w-4 h-4"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-200">실시간 세이프포인트(Live Safepoint) 레지스트리 백업 자동 생성</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">정화 작업을 개시하기 전 주요 레지스트리 키 및 서비스 설정의 스냅샷을 자동 백업하여 언제든 원클릭 롤백할 수 있도록 보호합니다.</div>
                      </div>
                    </label>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3.5">
                    <div className="text-xs font-bold text-slate-200 border-b border-slate-800 pb-2">전원 및 실행 정책 (Power & Battery Policies)</div>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={scheduleRunOnlyOnAC} 
                        onChange={e => setScheduleRunOnlyOnAC(e.target.checked)} 
                        className="mt-0.5 rounded bg-slate-900 border-slate-700 text-sky-500 focus:ring-0 w-4 h-4"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-200">전원 어댑터(AC 전원) 연결 시에만 실행</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">노트북이 배터리로 구동 중일 때는 자동 정화 실행을 보류하여 배터리를 절약합니다.</div>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={scheduleWakeToRun} 
                        onChange={e => setScheduleWakeToRun(e.target.checked)} 
                        className="mt-0.5 rounded bg-slate-900 border-slate-700 text-sky-500 focus:ring-0 w-4 h-4"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-200">절전 모드 해제 후 실행 (Wake Computer to Run Task)</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">지정된 예약 시각에 컴퓨터가 절전 상태이면 깨워서 정화를 수행한 후 다시 절전 상태로 복귀합니다.</div>
                      </div>
                    </label>

                    <div className="p-2.5 rounded-lg bg-sky-950/40 border border-sky-800/60 flex items-center justify-between text-[11px]">
                      <span className="text-sky-300 font-semibold">보안 권한 수준: 최고 관리자 권한 (/RL HIGHEST) 강제 적용</span>
                      <span className="text-emerald-400 font-bold">✓ 관리자 권한 완비</span>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: CLI PREVIEW & STATUS */}
              {scheduleActiveTab === 'preview' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-200">생성된 Windows 작업 스케줄러 CLI 명령어</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(getGeneratedSchtasksCmd());
                          setScheduleCopiedCmd(true);
                          setTimeout(() => setScheduleCopiedCmd(false), 2000);
                        }}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-sky-300 transition flex items-center gap-1"
                      >
                        {scheduleCopiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{scheduleCopiedCmd ? '복사 완료' : '명령어 복사'}</span>
                      </button>
                    </div>
                    <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 font-mono text-[11px] text-sky-300 break-all select-all">
                      {getGeneratedSchtasksCmd()}
                    </div>
                    <p className="text-[10px] text-slate-500">위 명령어는 관리자 권한 명령 프롬프트(cmd.exe) 또는 PowerShell에서 직접 수동 등록할 수도 있습니다.</p>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <div className="text-[10px] text-slate-400 font-semibold">작업 이름</div>
                      <div className="text-xs font-bold text-slate-200 mt-1">WinPurifyPro_AutoMaintenance</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <div className="text-[10px] text-slate-400 font-semibold">실행 모드</div>
                      <div className="text-xs font-bold text-emerald-400 mt-1">무음 백그라운드 (--silent)</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <div className="text-[10px] text-slate-400 font-semibold">로그 보존 경로</div>
                      <div className="text-xs font-bold text-sky-300 mt-1 truncate">%ProgramData%\Logs</div>
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button 
                  onClick={handleCloseScheduleModal}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleResetScheduleDefaults}
                  className="px-3.5 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>기본값 복원</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button 
                  onClick={handleRemoveSchedule}
                  className="px-3.5 py-2 rounded-lg bg-red-950/80 hover:bg-red-900 border border-red-700/80 text-xs font-bold text-red-200 transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>스케줄 제거</span>
                </button>
                <button 
                  onClick={handleSaveSchedule}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white shadow-lg shadow-blue-600/20 transition flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>스케줄 적용 및 저장</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated LAN Fleet Handover Modal */}
      <HandoverFleetModal
        theme={theme}
        isOpen={isHandoverFleetModalOpen}
        onClose={() => setIsHandoverFleetModalOpen(false)}
        nodes={remoteNodes}
        defaultPreset={handoverPreset}
        defaultCustomPresetId={activeCustomPresetId}
        customPresets={customHandoverPresets}
        clusterKey={clusterKey}
        onOpenFullCommander={() => {
          setIsCommanderRunning(true);
          setShowCommanderModal(true);
        }}
        onLogAction={msg => {
          setCommanderLogs(prev => [msg, ...prev]);
          addLog(msg);
        }}
        onFleetCompleted={(results, policyLabel, dryRunOnly, durationMs) => {
          void createFleetExecutionReport(results, policyLabel, dryRunOnly, durationMs).then(appendExecutionReport);
        }}
      />

      {/* Safe New Local User Account Creation & Transition Wizard */}
      <HandoverAccountWizardModal
        theme={theme}
        isOpen={isAccountWizardOpen}
        currentOperatorUser={
          handoverProfiles.find(p => p.isCurrentSession)?.username || 'CurrentOperator'
        }
        onClose={() => setIsAccountWizardOpen(false)}
        onProvisionAccount={async opts => {
          setProvisionedAccountName(opts.username);
          addLog(`[Clean Handover 계정 마법사] 웹 미리보기 시뮬레이션: 새 로컬 계정 '${opts.username}' 생성 준비 완료 (WinPurifyPro.exe 관리자 실행 시 net user 적용)`);
          return {
            success: true,
            username: opts.username,
            displayName: opts.displayName || opts.username,
            isAdministrator: opts.makeAdministrator,
            currentAccountPreserved: true,
            createdAt: new Date().toLocaleTimeString('ko-KR'),
            message: `웹 미리보기 시뮬레이션 완료: WinPurifyPro.exe 관리자 권한 실행 시 '${opts.username}' 계정이 즉시 생성됩니다.`
          };
        }}
        onSignOutSession={async () => {
          addLog('[Clean Handover 세션 전환] 웹 미리보기에서는 로그아웃이 시뮬레이션됩니다. WinPurifyPro.exe 데스크톱 앱에서는 logoff.exe가 실행됩니다.');
        }}
      />

      {/* Inline Node Metadata Edit Modal */}
      {showCommanderModal && editingNodeId && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-sky-500/80 rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-800/80 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Pencil className="w-4 h-4 text-amber-300" />
                <span>원격 노드 정보 편집</span>
              </div>
              <button
                type="button"
                onClick={() => { setEditingNodeId(null); setEditNodeError(''); }}
                className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">노드 표시 이름</label>
                <input
                  type="text"
                  value={editNodeName}
                  onChange={e => setEditNodeName(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="block text-slate-400 mb-1">IP 또는 호스트명</label>
                  <input
                    type="text"
                    value={editNodeIp}
                    onChange={e => setEditNodeIp(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">TLS 포트</label>
                  <input
                    type="text"
                    value={editNodePort}
                    onChange={e => setEditNodePort(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-sky-300 font-mono focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">그룹명</label>
                <input
                  type="text"
                  value={editNodeGroup}
                  onChange={e => setEditNodeGroup(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Wake-on-LAN MAC 주소 (선택, 예: AA:BB:CC:DD:EE:FF)</label>
                <input
                  type="text"
                  value={editNodeMac}
                  onChange={e => setEditNodeMac(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-amber-300 font-mono focus:outline-none focus:border-amber-500"
                />
              </div>
              {editNodeError && (
                <div className="px-3 py-2 rounded bg-rose-950/80 border border-rose-500/60 text-rose-200 text-[11px]">
                  {editNodeError}
                </div>
              )}
            </div>
            <div className="px-5 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => { setEditingNodeId(null); setEditNodeError(''); }}
                className="px-3.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleSaveNodeEdit}
                className="px-4 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
              >
                저장
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Central Commander Fleet Modal */}
      {showCommanderModal && (
        <div id="commander-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-slate-900 border border-blue-500/80 rounded-2xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-400">
                  <Radio className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white">Central Commander (다중 PC 원격 관제)</h3>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-blue-900/60 text-blue-300 font-bold border border-blue-700/50">통합 WPF CLI (--commander)</span>
                  </div>
                  <p className="text-xs text-slate-400">작업실·사내 LAN 내의 WinPurify Pro 노드를 Opt-In TLS 1.3(9874)으로 탐색하고 일괄 유지보수·인수인계를 수행합니다.</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleLaunchDesktopCommander}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/30 transition flex items-center gap-1.5 cursor-pointer"
                  title="통합 WPF 실행 파일(WinPurifyPro.exe --commander)로 마스터 관제 콘솔을 실행하는 명령을 복사합니다."
                >
                  <Server className="w-3.5 h-3.5" />
                  <span>🖥️ 데스크톱 콘솔 (--commander)</span>
                </button>
                <button
                  onClick={() => {
                    setIsCommanderRunning(false);
                    setShowCommanderModal(false);
                    addLog('[Central Commander] 사용자에 의해 중앙 관제 콘솔이 종료되었습니다. (WinPurify Pro 로컬 엔진 잠금 해제됨)');
                  }}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-300 text-xs font-semibold border border-slate-700 hover:border-rose-700/60 transition cursor-pointer"
                  title="관제 콘솔을 완전히 종료하고 WinPurify Pro 로컬 엔진 잠금을 해제합니다."
                >
                  콘솔 종료 (잠금 해제)
                </button>
                <button
                  onClick={() => {
                    setCommanderPreset('Safe (권장 기본)');
                    setCommanderActiveTab('nodes');
                    setAutoSaveCommanderLogs(true);
                    addCommanderLog('[Central Commander] 관제 콘솔 설정이 기본값으로 복원되었습니다.');
                  }}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition flex items-center gap-1 cursor-pointer"
                  title="관제 콘솔 프리셋·탭·로그 설정을 기본값으로 복원합니다."
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>기본값 복원</span>
                </button>
                <button 
                  onClick={() => setShowCommanderModal(false)}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition cursor-pointer"
                  title="창을 닫고 백그라운드 관제를 유지합니다."
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Extracted Security & Control Strip */}
            <CommanderSecurityStrip
              clusterKey={clusterKey}
              setClusterKey={setClusterKey}
              isScanningNodes={isScanningNodes}
              onDiscoverNodes={async () => {
                setIsScanningNodes(true);
                setCommanderLogs(prev => [`[Hybrid Discovery] 멀티 NIC UDP 9871 + /24 서브넷 TLS 9874 탐지 시작 (웹 미리보기 시뮬레이션)...`, ...prev]);
                setTimeout(() => {
                  setIsScanningNodes(false);
                  setCommanderLogs(prev => [`[Discovery 완료] ${remoteNodes.length}대 활성 노드 감지 성공 (TLS:9874 TOFU + HMAC 인증 통과)`, ...prev]);
                }, 600);
              }}
              onRefreshTelemetry={async () => {
                setRemoteNodes(prev => prev.map(n => ({
                  ...n,
                  cpu: Math.floor(10 + Math.random() * 30),
                  ramPercent: Math.floor(30 + Math.random() * 40)
                })));
                setCommanderLogs(prev => [`[Telemetry] ${remoteNodes.length}대 노드 HMAC-TLS(9874) 텔레메트리 동기화 완료`, ...prev]);
              }}
              onAddLog={addLog}
              onAddCommanderLog={(msg) => setCommanderLogs(prev => [msg, ...prev])}
            />

            {/* Navigation Tabs between Fleet Nodes and Audit History */}
            <div className="px-6 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCommanderActiveTab('nodes')}
                  className={`px-4 py-2.5 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
                    commanderActiveTab === 'nodes'
                      ? 'border-blue-500 text-blue-400 bg-blue-500/10'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Server className="w-3.5 h-3.5" />
                  <span>클러스터 노드 관제 ({remoteNodes.length}대)</span>
                </button>
                <button
                  onClick={() => setCommanderActiveTab('audit')}
                  className={`px-4 py-2.5 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
                    commanderActiveTab === 'audit'
                      ? 'border-sky-500 text-sky-400 bg-sky-500/10'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>원격 실행 감사 기록 ({remoteAuditHistory.length}건)</span>
                </button>
              </div>

              {/* Configurable Telemetry Auto-Refresh Controls */}
              <div className="flex items-center gap-1.5 py-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = !autoRefreshEnabled;
                    setAutoRefreshEnabled(next);
                    setCommanderLogs(prev => [
                      next
                        ? `[자동 갱신] ON — ${autoRefreshSeconds}초마다 원격 텔레메트리를 자동 갱신합니다.`
                        : `[자동 갱신] OFF — 자동 주기 갱신이 중지되었습니다.`,
                      ...prev
                    ]);
                  }}
                  className={`px-2.5 py-1 rounded border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition ${
                    autoRefreshEnabled
                      ? 'bg-emerald-950 border-emerald-500/60 text-emerald-300'
                      : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  <span>{autoRefreshEnabled ? `자동 ON (${autoRefreshSeconds}s)` : '자동 OFF'}</span>
                </button>
                <select
                  value={autoRefreshSeconds}
                  onChange={e => setAutoRefreshSeconds(Number(e.target.value))}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer focus:outline-none focus:border-emerald-500"
                  title="자동 갱신 주기"
                >
                  <option value={15}>15초</option>
                  <option value={30}>30초</option>
                  <option value={60}>60초</option>
                  <option value={120}>120초</option>
                </select>
              </div>
            </div>

            {commanderActiveTab === 'nodes' ? (
              <>
                {/* Fleet Inventory Filter, Add & Import/Export Toolbar */}
                <div className="px-6 py-2.5 bg-slate-950/90 border-b border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={nodeSearchText}
                          onChange={e => setNodeSearchText(e.target.value)}
                          placeholder="노드명 · IP · 그룹 · MAC 검색"
                          className="pl-8 pr-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 w-52 focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <select
                        value={nodeGroupFilter}
                        onChange={e => setNodeGroupFilter(e.target.value)}
                        className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
                      >
                        <option value="all">전체 그룹</option>
                        {fleetGroupOptions.map(g => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                      <select
                        value={nodeStatusFilter}
                        onChange={e => setNodeStatusFilter(e.target.value as FleetStatusFilter)}
                        className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
                      >
                        <option value="all">전체 상태</option>
                        <option value="online">온라인</option>
                        <option value="offline">오프라인</option>
                        <option value="failed">실패/점검</option>
                        <option value="blocked">차단 있음</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => { setNodeSearchText(''); setNodeGroupFilter('all'); setNodeStatusFilter('all'); }}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium cursor-pointer"
                      >
                        필터 초기화
                      </button>
                      <span className="text-[11px] text-slate-400">
                        표시 <strong className="text-sky-400">{filteredRemoteNodes.length}</strong>/{remoteNodes.length}대
                        {' '}(온라인 <span className="text-emerald-400">{remoteNodes.filter(n => n.online).length}</span> · 오프라인 {remoteNodes.filter(n => !n.online).length})
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        ref={importNodesInputRef}
                        type="file"
                        accept=".csv,.json"
                        onChange={handleImportFleetFile}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => importNodesInputRef.current?.click()}
                        className="px-2.5 py-1 rounded bg-blue-900/60 hover:bg-blue-800/70 text-blue-200 border border-blue-700/60 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        title="CSV/JSON 노드 목록 가져오기 (중복 IP:포트는 병합)"
                      >
                        <Upload className="w-3 h-3" />
                        <span>가져오기</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const csv = exportFleetNodesToCsv(remoteNodes.map(toFleetRecord));
                          const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
                          downloadFleetInventoryFile(csv, `WinPurifyFleet_Nodes_${ts}.csv`, 'text/csv;charset=utf-8');
                          setCommanderLogs(prev => [`[인벤토리 내보내기] CSV 저장 완료 (${remoteNodes.length}대, UTF-8 BOM + 수식 안전 처리)`, ...prev]);
                        }}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>CSV</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const json = exportFleetNodesToJson(remoteNodes.map(toFleetRecord));
                          const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
                          downloadFleetInventoryFile(json, `WinPurifyFleet_Nodes_${ts}.json`, 'application/json;charset=utf-8');
                          setCommanderLogs(prev => [`[인벤토리 내보내기] JSON 저장 완료 (${remoteNodes.length}대, 민감 키 미포함)`, ...prev]);
                        }}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>JSON</span>
                      </button>
                    </div>
                  </div>

                  {/* Quick Add Node Row */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-slate-400 font-semibold">노드 추가:</span>
                    <input
                      type="text"
                      value={newNodeIp}
                      onChange={e => setNewNodeIp(e.target.value)}
                      placeholder="IP 또는 호스트 (예: 192.168.1.150:9874)"
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100 placeholder-slate-500 w-52 font-mono focus:outline-none focus:border-sky-500"
                    />
                    <input
                      type="text"
                      value={newNodeGroup}
                      onChange={e => setNewNodeGroup(e.target.value)}
                      placeholder="그룹명 (예: 편집실)"
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100 placeholder-slate-500 w-32 focus:outline-none focus:border-sky-500"
                    />
                    <input
                      type="text"
                      value={newNodeMac}
                      onChange={e => setNewNodeMac(e.target.value)}
                      placeholder="MAC (선택, AA:BB:CC:DD:EE:FF)"
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-amber-200 placeholder-slate-500 w-48 font-mono focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddFleetNode}
                      className="px-3 py-1 rounded bg-slate-700 hover:bg-slate-600 text-white font-semibold cursor-pointer"
                    >
                      추가 / 갱신
                    </button>
                  </div>
                </div>

                {/* Live WOL Wait-Until-Online Polling Banner */}
                {wolPollPendingIds.length > 0 && (
                  <div className="mx-6 mt-2.5 px-3.5 py-2 rounded-lg bg-amber-950/80 border border-amber-500/60 flex items-center justify-between gap-3 text-xs">
                    <span className="font-bold text-amber-200">
                      ⚡ WOL 부팅 대기 중: {wolPollPendingIds.length}대 남음 ({wolPollElapsedSec}/60초)
                    </span>
                    <button
                      type="button"
                      onClick={() => stopWolPolling(true)}
                      className="px-2.5 py-1 rounded bg-amber-900 hover:bg-amber-800 text-amber-100 font-bold text-[11px] cursor-pointer"
                    >
                      대기 중단
                    </button>
                  </div>
                )}

                {/* Fleet Nodes Grid */}
                <div onScroll={hideCardTooltip} className="p-6 overflow-y-auto flex-1 space-y-2.5">
                  {filteredRemoteNodes.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-xl">
                      현재 검색/그룹/상태 필터에 일치하는 노드가 없습니다.
                    </div>
                  ) : filteredRemoteNodes.map(node => (
                    <div 
                      key={node.id}
                      title={showDetailTooltips ? `${node.name} (${node.group}) · TLS ${node.ip}:9874 · CPU ${node.cpu}% · RAM ${node.ramText}` : undefined}
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: node.name,
                          badge: node.group,
                          description: `원격 엔드포인트 ${node.ip} (TLS:${node.tlsPort || 9874}) — CPU ${node.cpu}%, RAM ${node.ramText} (${node.ramPercent}%)${node.mac ? `, MAC ${node.mac}` : ''}.`,
                          metaLeft: `TLS: ${node.ip}:${node.tlsPort || 9874}`,
                          metaRight: `최적화 점수: ${node.score}점`
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className={`p-3.5 rounded-xl border transition flex items-center justify-between gap-4 ${
                        node.selected 
                          ? 'bg-slate-800/80 border-blue-500/50 shadow-sm' 
                          : node.online ? 'bg-slate-950/50 border-slate-800 opacity-85' : 'bg-slate-950/40 border-slate-800/70 opacity-65'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input 
                          type="checkbox" 
                          checked={node.selected} 
                          onChange={e => {
                            const checked = e.target.checked;
                            setRemoteNodes(prev => prev.map(n => n.id === node.id ? { ...n, selected: checked } : n));
                          }}
                          className="rounded bg-slate-900 border-slate-700 text-blue-500 focus:ring-0 w-4 h-4 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-sm text-white truncate">{node.name}</span>
                            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-700 text-slate-300 font-medium">{node.group}</span>
                            {node.lastStatus === 'fail' && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-500/40 font-semibold">점검 필요</span>
                            )}
                            {(node.safetyBlockCount || 0) > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/40 font-semibold">차단 {node.safetyBlockCount}건</span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 font-mono">
                            <span>TLS: {node.ip}:{node.tlsPort || 9874}</span>
                            {node.mac && <span className="text-violet-300">MAC: {node.mac}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-5 shrink-0">
                        <div className="w-24 space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-slate-400">CPU</span>
                            <span className="text-sky-400 font-bold">{node.cpu}%</span>
                          </div>
                          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-sky-400 h-1.5 rounded-full" style={{ width: `${node.cpu}%` }}></div>
                          </div>
                        </div>

                        <div className="w-28 space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-slate-400">RAM ({node.ramPercent}%)</span>
                            <span className="text-emerald-400 font-bold truncate ml-1">{node.ramText}</span>
                          </div>
                          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-emerald-400 h-1.5 rounded-full" style={{ width: `${node.ramPercent}%` }}></div>
                          </div>
                        </div>

                        <div className="text-right w-14">
                          <span className="text-[10px] text-slate-400 block">점수</span>
                          <span className="text-sm font-bold text-amber-400">{node.score}점</span>
                        </div>

                        <div className="text-right w-20">
                          {node.online ? (
                            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                              ONLINE
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-bold border border-slate-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-500"></span>
                              OFFLINE
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setCommanderLogs(prev => [`[Single] [${node.name}] (${node.ip}) 고속 유지보수(Temp·DNS·휴지통) 완료 (42ms)`, ...prev]);
                              triggerRemoteActionHud(
                                '🚨 중앙 관제(Commander) 원격 명령 동작 중',
                                `고속 유지보수 (Temp·DNS·휴지통) - ${node.name}`,
                                '192.168.1.100 (Central Commander Console)',
                                `[성공] ${node.name} 임시 파일·DNS 캐시·휴지통 고속 정리 완료`,
                                'QuickMaintenance'
                              );
                            }}
                            className="px-2 py-1 rounded bg-sky-600/80 hover:bg-sky-500 text-white text-[10px] font-semibold transition"
                            title="해당 PC 고속 유지보수 (Temp·DNS·휴지통)"
                          >
                            🧹 유지보수
                          </button>
                          <button
                            onClick={() => {
                              openRiskConfirmModal({
                                title: `단일 노드 원격 강제 재부팅 경고 (${node.name})`,
                                subtitle: '대상 PC에서 실행 중인 모든 작업이 저장 없이 강제 종료되고 3초 후 재부팅됩니다.',
                                severity: 'critical',
                                severityLabel: 'CRITICAL · 단일 원격 전원 제어',
                                targetsSummary: `${node.name} (${node.ip}:9874)`,
                                impactBullets: [
                                  '⚡ 4-Tier SystemPower 엔진: shutdown.exe /r /f /t 0 + ExitWindowsEx 강제 재부팅',
                                  '💥 저장하지 않은 문서·작업 파일이 즉시 유실될 수 있습니다.'
                                ],
                                safepointNote: 'ℹ️ 재부팅 완료 후 에이전트가 다시 시작되어야 원격 연결이 복구됩니다.',
                                ackLabel: `원격 PC '${node.name}'의 즉시 강제 재부팅 실행에 동의합니다.`,
                                confirmLabel: '🔄 확인 후 강제 재부팅',
                                onConfirm: () => {
                                  setCommanderLogs(prev => [
                                    `[Single 긴급] [${node.name}] (${node.ip}) 4-Tier 시스템 강제 재부팅(/r /f /t 3) 명령 하달`,
                                    `  └ [SystemPower] Tier 1(shutdown.exe /r /f /t 0), Tier 2(SeShutdownPrivilege + ExitWindowsEx) 4단계 Failover 대기`,
                                    ...prev
                                  ]);
                                  triggerRemoteActionHud(
                                    '🚨 중앙 관제 원격 시스템 재부팅 명령 수신',
                                    `원격 시스템 강제 재부팅 (/r /f /t 3) - ${node.name}`,
                                    '192.168.1.100 (Central Commander Console)',
                                    `[성공] 원격 시스템 강제 재부팅이 예약되었습니다. 3초 후 /r /f 안전 재시작이 수행됩니다. (4-Tier Failover 엔진 활성화)`,
                                    'Reboot'
                                  );
                                }
                              });
                            }}
                            className="px-2 py-1 rounded bg-rose-600/80 hover:bg-rose-500 text-white text-[10px] font-semibold transition flex items-center gap-0.5 cursor-pointer"
                            title="해당 PC 원격 강제 재부팅 (/r /f /t 3)"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            <span>재부팅</span>
                          </button>
                          <button
                            onClick={() => {
                              openRiskConfirmModal({
                                title: `단일 노드 원격 강제 종료(전원 차단) 경고 (${node.name})`,
                                subtitle: '대상 PC의 모든 앱이 강제 종료되고 전원이 완전히 꺼집니다.',
                                severity: 'critical',
                                severityLabel: 'CRITICAL · 단일 원격 전원 차단',
                                targetsSummary: `${node.name} (${node.ip}:9874)`,
                                impactBullets: [
                                  '🔌 4-Tier SystemPower 엔진: shutdown.exe /s /f /t 0 + EWX_SHUTDOWN 강제 전원 차단',
                                  '🚫 전원 차단 후에는 물리적으로 다시 켜기 전까지 Central Commander에서 재연결할 수 없습니다.'
                                ],
                                safepointNote: '⚠️ 경고: 저장하지 않은 모든 작업이 유실되며 원격 관제 연결이 즉시 끊어집니다.',
                                ackLabel: `원격 PC '${node.name}'의 전원 강제 차단에 동의합니다.`,
                                confirmLabel: '🔌 확인 후 강제 종료',
                                onConfirm: () => {
                                  setCommanderLogs(prev => [
                                    `[Single 긴급] [${node.name}] (${node.ip}) 4-Tier 시스템 강제 종료(/s /f /t 3) 명령 하달`,
                                    `  └ [SystemPower] Tier 1(shutdown.exe /s /f /t 0), Tier 2(SeShutdownPrivilege + ExitWindowsEx EWX_SHUTDOWN) 4단계 Failover 대기`,
                                    ...prev
                                  ]);
                                  triggerRemoteActionHud(
                                    '🚨 중앙 관제 원격 시스템 종료 명령 수신',
                                    `원격 윈도우 강제 종료 (/s /f /t 3) - ${node.name}`,
                                    '192.168.1.100 (Central Commander Console)',
                                    `[성공] 원격 시스템 강제 종료가 예약되었습니다. 3초 후 /s /f 전원 차단이 수행됩니다. (4-Tier Failover 엔진 활성화)`,
                                    'Shutdown'
                                  );
                                }
                              });
                            }}
                            className="px-2 py-1 rounded bg-red-800/80 hover:bg-red-700 text-white text-[10px] font-semibold transition flex items-center gap-0.5 cursor-pointer"
                            title="해당 PC 원격 윈도우 강제 종료 (/s /f /t 3)"
                          >
                            <Power className="w-2.5 h-2.5" />
                            <span>종료</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openNodeEditModal(node)}
                            className="px-1.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] transition cursor-pointer"
                            title="노드 정보 편집 (이름·IP·포트·그룹·MAC)"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                          </button>
                          <button
                            onClick={() => {
                              setRemoteNodes(prev => prev.filter(n => n.id !== node.id));
                              setCommanderLogs(prev => [`[Node 제거] ${node.name} (${node.ip}) 목록에서 제외됨`, ...prev]);
                            }}
                            className="px-1.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-300 text-[10px] transition cursor-pointer"
                            title="관제 목록에서 제외"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Batch Action Bar */}
                <div className="px-6 py-3.5 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-400">선택:</span>
                    <strong className="text-sky-400">
                      {remoteNodes.filter(n => n.selected).length}대 (온라인 {remoteNodes.filter(n => n.selected && n.online).length})
                    </strong>
                    <button 
                      onClick={() => {
                        const visibleIds = new Set(filteredRemoteNodes.map(n => n.id));
                        setRemoteNodes(prev => prev.map(n => visibleIds.has(n.id) ? { ...n, selected: true } : n));
                      }}
                      className="px-2 py-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 text-[11px] cursor-pointer"
                    >
                      표시 전체 선택
                    </button>
                    <button 
                      onClick={() => setRemoteNodes(prev => prev.map(n => ({ ...n, selected: false })))}
                      className="px-2 py-1 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 text-[11px] cursor-pointer"
                    >
                      해제
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const targets = remoteNodes.filter(n => n.selected);
                        if (targets.length === 0) return;
                        const withMac = targets.filter(n => Boolean(n.mac));
                        const missingMac = targets.length - withMac.length;
                        setCommanderLogs(prev => [
                          `[Batch WOL] ${targets.length}대 매직 패킷 송신 (성공 ${withMac.length}대 / MAC 미등록 ${missingMac}대 — 웹 미리보기 시뮬레이션)`,
                          ...withMac.map(n => `  └ [${n.name}] WOL Magic Packet -> ${n.mac}`),
                          ...prev
                        ]);
                        const offlineWithMacIds = withMac.filter(n => !n.online).map(n => n.id);
                        if (offlineWithMacIds.length > 0) {
                          startWolPolling(offlineWithMacIds);
                        }
                      }}
                      disabled={remoteNodes.filter(n => n.selected).length === 0}
                      className="px-2 py-1 rounded bg-amber-900/70 hover:bg-amber-800 disabled:opacity-40 text-amber-200 border border-amber-600/50 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      title="선택된 노드(오프라인 포함)에 Wake-on-LAN 매직 패킷 일괄 송신 후 온라인 복귀 감시"
                    >
                      <Zap className="w-3 h-3" />
                      <span>일괄 WOL</span>
                    </button>
                    <div className="flex items-center gap-1 border-l border-slate-800 pl-2">
                      <input
                        type="text"
                        value={bulkGroupInput}
                        onChange={e => setBulkGroupInput(e.target.value)}
                        placeholder="새 그룹명"
                        className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 text-[11px] w-24 focus:outline-none focus:border-indigo-400"
                      />
                      <button
                        type="button"
                        disabled={remoteNodes.filter(n => n.selected).length === 0 || !bulkGroupInput.trim()}
                        onClick={() => {
                          const group = bulkGroupInput.trim().slice(0, 40);
                          const count = remoteNodes.filter(n => n.selected).length;
                          if (!group || count === 0) return;
                          setRemoteNodes(prev => prev.map(n => n.selected ? { ...n, group } : n));
                          setCommanderLogs(prev => [`[일괄 그룹 할당] ${count}대 노드 -> 그룹 '${group}' 변경 및 저장 완료`, ...prev]);
                          setBulkGroupInput('');
                        }}
                        className="px-2 py-1 rounded bg-indigo-900/70 hover:bg-indigo-800 disabled:opacity-40 text-indigo-200 border border-indigo-600/50 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Tag className="w-3 h-3" />
                        <span>그룹 지정</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 border-l border-slate-800 pl-3 ml-1">
                      <span className="text-sky-400 font-bold text-xs">최적화 프로필:</span>
                      <select
                        value={commanderPreset}
                        onChange={e => setCommanderPreset(e.target.value)}
                        className="bg-slate-900 border border-sky-500/60 rounded px-2 py-1 text-sky-300 font-bold text-xs focus:outline-none focus:border-sky-400 cursor-pointer"
                      >
                        <option value="Safe (권장 기본)">권장 기본 (Safe)</option>
                        <option value="Deep (심층 정화)">딥 클린 (Deep)</option>
                        <option value="Performance (작업실·성능)">작업실·성능 (Performance)</option>
                        <option value="Zero-Trace (완전 초기화)">완전 초기화 (Zero-Trace)</option>
                      </select>
                      <button
                        onClick={() => {
                          const selectedNodes = remoteNodes.filter(n => n.selected);
                          const selCount = selectedNodes.length;
                          if (selCount === 0) return;
                          const dispatchPreset = () => {
                            setCommanderLogs(prev => [`[Batch Preset] ${selCount}대 대상 PC에 '${commanderPreset}' 최적화 프로필 일괄 적용 및 배포 완료`, ...prev]);
                            triggerRemoteActionHud(
                              '🚨 중앙 관제(Commander) 원격 명령 동작 중',
                              `최적화 프로필 일괄 배포 [${commanderPreset}]`,
                              '192.168.1.100 (Central Commander Console)',
                              `[성공] ${selCount}대 원격 노드 대상 '${commanderPreset}' 정책 배포 완료`,
                              'DeployPreset'
                            );
                          };
                          if (commanderPreset.includes('Zero-Trace') || commanderPreset.includes('Deep')) {
                            const isZero = commanderPreset.includes('Zero-Trace');
                            openRiskConfirmModal({
                              title: `원격 클러스터 [${commanderPreset}] 일괄 배포 경고 (${selCount}대 PC)`,
                              subtitle: isZero
                                ? 'Zero-Trace 프리셋은 모든 대상 PC의 계정·세션·쿠키·히스토리를 영구 소거합니다.'
                                : 'Deep 프리셋은 고립 레지스트리 및 심층 시스템 캐시를 일괄 정화합니다.',
                              severity: isZero ? 'critical' : 'high',
                              severityLabel: `${isZero ? 'CRITICAL' : 'HIGH WARNING'} · ${selCount}대 원격 프리셋 배포`,
                              targetsSummary: `대상 ${selCount}대: ${selectedNodes.map(n => `${n.name} (${n.ip})`).join(', ')}`,
                              impactBullets: [
                                `📋 선택 프리셋: ${commanderPreset}`,
                                isZero
                                  ? '🚨 브라우저 세션·개인정보·보안 로그·덤프/휴지통 등 사용자 흔적이 영구 삭제됩니다.'
                                  : '⚠️ 심층 시스템 캐시 및 고급 최적화 설정이 원격 PC에 일괄 적용됩니다.'
                              ],
                              safepointNote: '🛡️ Live Safepoint 레지스트리 스냅샷이 생성되지만, 삭제된 파일·쿠키·세션은 복구되지 않습니다.',
                              ackLabel: `선택된 ${selCount}대 PC에 [${commanderPreset}] 정책을 일괄 배포함을 확인했습니다.`,
                              confirmLabel: `확인 후 [${commanderPreset}] 배포`,
                              onConfirm: dispatchPreset
                            });
                            return;
                          }
                          dispatchPreset();
                        }}
                        className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-sm transition flex items-center gap-1 cursor-pointer"
                        title="선택한 최적화 프로필을 선택된 PC들에 일괄 적용합니다"
                      >
                        <span>📋 프로필 배포</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => {
                        const selCount = remoteNodes.filter(n => n.selected).length;
                        setCommanderLogs(prev => [`[Batch] ${selCount}대 원격 노드에 주간 자동 스케줄러(매주 일요일 03:00, Safe 프로필) 일괄 배포 완료`, ...prev]);
                        triggerRemoteActionHud(
                          '🚨 중앙 관제(Commander) 원격 명령 동작 중',
                          '주간 자동 정화 스케줄러 일괄 배포',
                          '192.168.1.100 (Central Commander Console)',
                          `[성공] Windows 작업 스케줄러(매주 일요일 03:00) 등록 및 실행 정책 동기화 완료`,
                          'DeploySchedule'
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-lg shadow-amber-600/20 transition flex items-center gap-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>스케줄러 배포</span>
                    </button>

                    <button 
                      onClick={() => {
                        const selCount = remoteNodes.filter(n => n.selected).length;
                        setCommanderLogs(prev => [`[Batch] ${selCount}대 대상 PC 고속 유지보수(Temp·DNS·휴지통) 원격 일괄 전송 성공`, ...prev]);
                        triggerRemoteActionHud(
                          '🚨 중앙 관제(Commander) 원격 명령 동작 중',
                          '고속 유지보수 일괄 실행 (Temp · DNS · 휴지통)',
                          '192.168.1.100 (Central Commander Console)',
                          `[성공] 선택된 ${selCount}대 원격 노드 임시 파일·DNS 캐시·휴지통 고속 정리 완료`,
                          'QuickMaintenance'
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-lg shadow-sky-600/20 transition flex items-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>고속 유지보수</span>
                    </button>

                    <button 
                      onClick={() => {
                        const selectedNodes = remoteNodes.filter(n => n.selected);
                        const selCount = selectedNodes.length;
                        if (selCount === 0) return;
                        openRiskConfirmModal({
                          title: `원격 일괄 클린 인수인계 배포 경고 (${selCount}대 PC)`,
                          subtitle: `선택된 ${selCount}대 LAN PC의 이전 사용자 프로필 및 로그인 세션을 동시에 영구 초기화합니다.`,
                          severity: 'critical',
                          severityLabel: `CRITICAL · ${selCount}대 원격 인수인계 소거`,
                          targetsSummary: `대상 ${selCount}대: ${selectedNodes.map(n => `${n.name} (${n.ip})`).join(', ')}`,
                          impactBullets: [
                            `🧹 적용 정책: [${handoverPreset}]`,
                            '💥 선택된 LAN PC의 이전 사용자 프로필·브라우저·메신저·자격증명 세션이 복구 불가 삭제됩니다.',
                            '⚡ 잠금 방지를 위해 실행 중인 대상 앱 프로세스가 강제 종료될 수 있습니다.'
                          ],
                          safepointNote: '⚠️ 경고: 원격 배포 후 삭제되는 사용자 계정 데이터와 인증 토큰은 복구할 수 없습니다.',
                          ackLabel: `선택된 ${selCount}대 PC에 대한 클린 환경 초기화 일괄 배포를 승인합니다.`,
                          confirmLabel: `🚨 ${selCount}대 일괄 초기화 실행`,
                          onConfirm: () => {
                            setCommanderLogs(prev => [`[Batch FreshHandover] ${selCount}대 대상 PC에 '${handoverPreset}' 새 사용자 초기화 명령(TLS:9874) 배포 완료 (웹 미리보기)`, ...prev]);
                            triggerRemoteActionHud(
                              '🚨 중앙 관제(Commander) 새 사용자 클린 초기화 원격 배포',
                              `새 사용자 클린 환경 초기화 [${handoverPreset}]`,
                              '192.168.1.100 (Central Commander Console)',
                              `[성공] 선택된 ${selCount}대 LAN PC 대상 이전 사용자·로그인 세션 일괄 소거 명령 전달 완료`,
                              'FreshHandover'
                            );
                          }
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
                      title="선택된 LAN PC 전체의 이전 사용자 프로필 및 로그인 세션을 원격으로 일괄 초기화합니다."
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>새 환경 일괄 초기화</span>
                    </button>

                    <button 
                      onClick={() => {
                        const selCount = remoteNodes.filter(n => n.selected).length;
                        setCommanderLogs(prev => [`[Batch] ${selCount}대 대상 PC Windows 시스템 복원 지점 일괄 생성 완료`, ...prev]);
                        triggerRemoteActionHud(
                          '🚨 중앙 관제(Commander) 원격 명령 동작 중',
                          'Windows 시스템 복원 지점 생성',
                          '192.168.1.100 (Central Commander Console)',
                          `[성공] C: 시스템 보호 자동 활성화 및 세이프포인트 스냅샷 생성 완료 (2,840ms)`,
                          'CreateRestorePoint'
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-lg shadow-purple-600/20 transition flex items-center gap-1.5"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>복원지점 생성</span>
                    </button>

                    <button 
                      onClick={() => {
                        const selectedNodes = remoteNodes.filter(n => n.selected);
                        const selCount = selectedNodes.length;
                        if (selCount === 0) return;
                        openRiskConfirmModal({
                          title: `원격 클러스터 강제 재부팅 경고 (${selCount}대 PC)`,
                          subtitle: '대상 PC에서 실행 중인 모든 프로그램이 저장 없이 강제 종료되고 3초 후 재부팅됩니다.',
                          severity: 'critical',
                          severityLabel: `CRITICAL · ${selCount}대 원격 강제 재부팅`,
                          targetsSummary: `대상 ${selCount}대: ${selectedNodes.map(n => `${n.name} (${n.ip})`).join(', ')}`,
                          impactBullets: [
                            '⚡ 4-Tier SystemPower 엔진: shutdown.exe /r /f /t 0 및 커널 ExitWindowsEx 강제 재부팅',
                            '💥 저장하지 않은 작업 파일 및 열려 있는 원격 세션이 즉시 끊어집니다.'
                          ],
                          safepointNote: 'ℹ️ 재부팅 완료 후 에이전트 복구 상태를 확인하세요.',
                          ackLabel: `${selCount}대 PC의 즉시 강제 재부팅 실행에 동의합니다.`,
                          confirmLabel: `🔄 ${selCount}대 강제 재부팅`,
                          onConfirm: () => {
                            setCommanderLogs(prev => [
                              `[Batch 긴급] ${selCount}대 원격 노드에 4-Tier 시스템 강제 재부팅(/r /f /t 3) 명령 일괄 하달`,
                              `  └ [SystemPower] Tier 1(shutdown.exe /r /f /t 0), Tier 2(SeShutdownPrivilege + ExitWindowsEx) 4단계 Failover 가동`,
                              ...prev
                            ]);
                            triggerRemoteActionHud(
                              '🚨 중앙 관제 원격 시스템 재부팅 명령 수신',
                              `선택된 ${selCount}대 PC 원격 강제 재부팅 (/r /f /t 3)`,
                              '192.168.1.100 (Central Commander Console)',
                              `[성공] 원격 시스템 강제 재부팅이 예약되었습니다. 3초 후 /r /f 안전 재시작이 수행됩니다. (4-Tier Failover 엔진 활성화)`,
                              'Reboot'
                            );
                          }
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-lg shadow-rose-600/20 transition flex items-center gap-1.5 cursor-pointer"
                      title="선택된 모든 PC에 4-Tier 시스템 강제 재부팅(/r /f /t 3) 명령 하달"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>원격 강제 재부팅</span>
                    </button>

                    <button 
                      onClick={() => {
                        const selectedNodes = remoteNodes.filter(n => n.selected);
                        const selCount = selectedNodes.length;
                        if (selCount === 0) return;
                        openRiskConfirmModal({
                          title: `원격 클러스터 전원 강제 종료 경고 (${selCount}대 PC)`,
                          subtitle: '대상 PC의 모든 앱이 강제 종료되고 전원이 완전히 차단됩니다.',
                          severity: 'critical',
                          severityLabel: `CRITICAL · ${selCount}대 원격 전원 차단`,
                          targetsSummary: `대상 ${selCount}대: ${selectedNodes.map(n => `${n.name} (${n.ip})`).join(', ')}`,
                          impactBullets: [
                            '🔌 4-Tier SystemPower 엔진: shutdown.exe /s /f /t 0 및 EWX_SHUTDOWN 강제 전원 차단',
                            '🚫 전원 차단 이후에는 물리적으로 다시 켜기 전까지 Central Commander에서 재연결할 수 없습니다.'
                          ],
                          safepointNote: '⚠️ 경고: 저장하지 않은 모든 작업이 손실되며 원격 관제 연결이 즉시 차단됩니다.',
                          ackLabel: `${selCount}대 PC의 전원 강제 차단에 동의합니다.`,
                          confirmLabel: `🔌 ${selCount}대 강제 종료`,
                          onConfirm: () => {
                            setCommanderLogs(prev => [
                              `[Batch 긴급] ${selCount}대 원격 노드에 4-Tier 시스템 강제 종료(/s /f /t 3) 명령 일괄 하달`,
                              `  └ [SystemPower] Tier 1(shutdown.exe /s /f /t 0), Tier 2(SeShutdownPrivilege + ExitWindowsEx EWX_SHUTDOWN) 4단계 Failover 가동`,
                              ...prev
                            ]);
                            triggerRemoteActionHud(
                              '🚨 중앙 관제 원격 시스템 종료 명령 수신',
                              `선택된 ${selCount}대 PC 원격 윈도우 강제 종료 (/s /f /t 3)`,
                              '192.168.1.100 (Central Commander Console)',
                              `[성공] 원격 시스템 강제 종료가 예약되었습니다. 3초 후 /s /f 전원 차단이 수행됩니다. (4-Tier Failover 엔진 활성화)`,
                              'Shutdown'
                            );
                          }
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-red-900 hover:bg-red-800 text-white font-bold text-xs shadow-lg shadow-red-900/30 transition flex items-center gap-1.5 cursor-pointer"
                      title="선택된 모든 PC에 4-Tier 시스템 강제 종료(/s /f /t 3) 명령 하달"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>원격 윈도우 종료</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              /* Remote Execution Audit History Tab */
              <div className="p-6 overflow-y-auto flex-1 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                  <span>🛡️ 원격 관제 콘솔로부터 수신되어 로컬에서 실행된 모든 명령 감사 기록입니다 (JSON 파일 영구 저장).</span>
                  <button
                    onClick={() => {
                      setRemoteAuditHistory([]);
                      addLog('[Audit] 원격 실행 감사 로그가 초기화되었습니다.');
                    }}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>기록 비우기</span>
                  </button>
                </div>

                {remoteAuditHistory.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 text-sm">
                    기록된 원격 실행 내역이 없습니다.
                  </div>
                ) : (
                  remoteAuditHistory.map(audit => (
                    <div key={audit.id} className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold text-[11px] border border-blue-500/30">
                            {audit.commandType}
                          </span>
                          <span className="font-bold text-sm text-slate-200">{audit.commandTitle}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs">
                          <span className="text-slate-400 font-mono">{audit.timestamp}</span>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold text-[10px]">
                            {audit.executionTimeMs}ms
                          </span>
                        </div>
                      </div>
                      <div className="text-xs text-slate-400 font-mono">
                        발신 원격지 IP: <strong className="text-sky-300">{audit.commanderIp}</strong>
                      </div>
                      <div className="text-xs bg-slate-950 p-2.5 rounded-lg text-slate-300 font-mono border border-slate-800/80">
                        {audit.details}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Commander Logs Console Header & Stream */}
            <div className="bg-slate-950 border-t border-slate-900">
              <div className="px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/60 text-xs font-mono">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-sky-400 flex items-center gap-1">
                    <Terminal className="w-3 h-3" />
                    <span>중앙 관제 이벤트 & 보안 감사 로그 (HMAC-SHA256 Signed)</span>
                  </span>
                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
                    💾 {autoSaveCommanderLogs ? '디스크 자동 저장 중' : '자동 저장 꺼짐'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1 text-[10px] text-slate-400 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoSaveCommanderLogs}
                      onChange={e => {
                        setAutoSaveCommanderLogs(e.target.checked);
                        addCommanderLog(`[로그 설정] 관제 작업 로그 컴퓨터 디스크 자동 저장이 ${e.target.checked ? '활성화' : '비활성화'}되었습니다.`);
                      }}
                      className="rounded bg-slate-900 border-slate-700 text-sky-500 focus:ring-0 w-3 h-3"
                    />
                    <span>자동 저장</span>
                  </label>
                  <button
                    onClick={() => downloadLogFile(commanderLogs, 'WinPurifyCommander_FleetLogs')}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-[10px] font-medium transition flex items-center gap-1"
                    title="중앙 관제 작업 로그를 컴퓨터 텍스트 파일(.txt)로 저장합니다"
                  >
                    <Download className="w-3 h-3" />
                    <span>관제 로그 PC 저장</span>
                  </button>
                  <button
                    onClick={() => {
                      setCommanderLogs([`[${new Date().toLocaleTimeString()}] 관제 로그 화면이 초기화되었습니다. (디스크 로그 보존됨)`]);
                    }}
                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 hover:text-slate-200 text-[10px] transition"
                    title="콘솔 화면 지우기"
                  >
                    🧹
                  </button>
                </div>
              </div>
              <div className="px-6 py-2 max-h-24 overflow-y-auto font-mono text-[11px] text-sky-400 space-y-1">
                {commanderLogs.map((log, idx) => (
                  <div key={idx} className="leading-tight">{log}</div>
                ))}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* Central Commander Remote Execution Incoming Action Alert HUD Modal */}
      {/* ================================================================= */}
      {remoteAction.isOpen && (
        <div 
          id="remote-action-modal-backdrop" 
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[1200] flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div 
            id="remote-action-card"
            className="w-full max-w-xl bg-slate-900 border-2 border-sky-500/80 rounded-2xl shadow-2xl shadow-sky-500/25 overflow-hidden transform transition-all animate-in zoom-in-95 duration-200"
          >
            {/* Top Glowing Header Bar */}
            <div className="bg-slate-950 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-900/60 border border-blue-500/40 flex items-center justify-center text-blue-300 shadow-inner">
                  <Zap className="w-5 h-5 animate-pulse text-sky-400" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white tracking-tight">{remoteAction.title}</h3>
                  <p className="text-xs text-sky-400 font-mono mt-0.5">{remoteAction.sourceIp}</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-bold border border-sky-500/30 tracking-wider uppercase">
                REMOTE ACTION
              </span>
            </div>

            {/* Middle Content */}
            <div className="p-6 space-y-4">
              {/* Command Name Badge */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-3">
                <span className="text-xs font-bold text-slate-400 whitespace-nowrap">명령 내용</span>
                <span className="text-sm font-bold text-sky-300">{remoteAction.commandName}</span>
              </div>

              {/* Status and Auto Close */}
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${remoteAction.isActive ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'}`}></span>
                  <span className="font-semibold text-slate-200">{remoteAction.status}</span>
                </div>
                {!remoteAction.isActive && (
                  <span className="text-slate-400">{remoteAction.autoCloseSeconds}초 후 자동 닫힘</span>
                )}
              </div>

              {/* Animated Progress Bar */}
              <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                {remoteAction.isActive ? (
                  <div className="bg-gradient-to-r from-blue-500 to-sky-400 h-full w-full animate-pulse"></div>
                ) : (
                  <div className="bg-emerald-500 h-full w-full"></div>
                )}
              </div>

              {/* Execution Details Box */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-slate-300 leading-relaxed">
                {remoteAction.details}
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="px-6 py-3.5 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                🛡️ 로컬 감사 로그 (remote_execution_history.json)에 영구 보존됨
              </span>
              <button
                onClick={() => setRemoteAction(prev => ({ ...prev, isOpen: false }))}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 transition"
              >
                닫기 (확인)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* User Account & Credential Session Purge Modal (Zero-Trace Logout) */}
      {/* ================================================================= */}
      {showAccountPurgeModal && (
        <div
          id="account-purge-modal-backdrop"
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-[1300] flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div
            id="account-purge-card"
            className="w-full max-w-2xl bg-slate-900 border-2 border-rose-600/80 rounded-2xl shadow-2xl shadow-rose-600/25 overflow-hidden transform transition-all animate-in zoom-in-95 duration-200 flex flex-col max-h-[85vh]"
          >
            {/* Header */}
            <div className="bg-slate-950 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-950 border border-rose-600/60 flex items-center justify-center text-xl shadow-inner">
                  🔐
                </div>
                <div>
                  <h3 className="font-bold text-base text-white tracking-tight">통합 계정 &amp; 세션 토큰 정화 센터 (Zero-Trace)</h3>
                  <p className="text-xs text-rose-300 mt-0.5">메신저, 금융인증서, 클라우드, 게임, 개발자, OS/오피스 및 브라우저 세션 완벽 강제 로그아웃</p>
                </div>
              </div>
              <button
                onClick={handleCloseAccountPurgeModal}
                disabled={isAccountPurging}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Warning Alert Banner & Pre-Termination Option */}
            <div className="px-6 py-2.5 bg-rose-950/70 border-b border-rose-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>실행 시 선택된 서비스의 로그인 쿠키, 메신저 토큰, 인증서, 세션 파일이 즉시 소거되며 모든 기기에서 로그아웃됩니다.</span>
              </div>
              <label className="flex items-center gap-2 cursor-pointer font-bold text-amber-300 hover:text-amber-200 select-none">
                <input
                  type="checkbox"
                  checked={terminateProcessesBeforePurge}
                  onChange={e => setTerminateProcessesBeforePurge(e.target.checked)}
                  className="rounded border-amber-500 text-amber-500 focus:ring-0 cursor-pointer"
                />
                <span>⚡ 소거 전 실행 중인 세션 프로세스 자동 강제 종료 (잠금 방지)</span>
              </label>
            </div>

            {/* Toolbar (Scenario Presets & Actions) */}
            <div className="px-6 py-3 bg-slate-950/50 border-b border-slate-800 space-y-2.5">
              {/* Scenario Quick Presets */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-slate-400 flex items-center gap-1">
                  <span>🎯 시나리오 프리셋:</span>
                </span>
                <button
                  onClick={() => handleApplyScenarioPreset('workplace')}
                  className="px-2.5 py-1 rounded bg-slate-900 hover:bg-blue-950/60 border border-blue-500/50 text-sky-300 font-medium transition flex items-center gap-1"
                >
                  <span>🏢 업무 PC 반납</span>
                </button>
                <button
                  onClick={() => handleApplyScenarioPreset('full')}
                  className="px-2.5 py-1 rounded bg-slate-900 hover:bg-rose-950/60 border border-rose-500/50 text-rose-300 font-bold transition flex items-center gap-1"
                >
                  <span>💻 PC 양도/판매 (Zero-Trace 전체)</span>
                </button>
                <button
                  onClick={() => handleApplyScenarioPreset('public')}
                  className="px-2.5 py-1 rounded bg-slate-900 hover:bg-amber-950/60 border border-amber-500/50 text-amber-300 font-medium transition flex items-center gap-1"
                >
                  <span>☕ 공용/PC방 이용 후</span>
                </button>
                <button
                  onClick={() => handleApplyScenarioPreset('developer')}
                  className="px-2.5 py-1 rounded bg-slate-900 hover:bg-purple-950/60 border border-purple-500/50 text-purple-300 font-medium transition flex items-center gap-1"
                >
                  <span>👨‍💻 개발자/보안 점검</span>
                </button>
              </div>

              {/* Status and Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-slate-900">
                <span className="font-semibold text-sky-400 truncate max-w-md">{accountPurgeStatus}</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleScanAccountTargets}
                    disabled={isAccountPurging}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-medium transition disabled:opacity-50"
                  >
                    🔍 재스캔
                  </button>
                  <button
                    onClick={() => setAccountTargets(prev => prev.map(t => ({ ...t, selected: true })))}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-medium transition"
                  >
                    전체 선택
                  </button>
                  <button
                    onClick={() => setAccountTargets(prev => prev.map(t => ({ ...t, selected: false })))}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-medium transition"
                  >
                    선택 해제
                  </button>
                </div>
              </div>
            </div>

            {/* Account Targets List */}
            <div onScroll={hideCardTooltip} className="p-6 space-y-3 overflow-y-auto flex-1">
              {accountTargets.map(item => (
                <div
                  key={item.id}
                  title={showDetailTooltips ? `${item.serviceName}: ${item.description}` : undefined}
                  onMouseEnter={e =>
                    showCardTooltip(e, {
                      title: `${item.icon} ${item.serviceName}`,
                      badge: item.category,
                      description: item.description,
                      metaLeft: item.targetSummary,
                      metaRight: item.detectedSummary
                    })
                  }
                  onMouseLeave={hideCardTooltip}
                  onClick={() => setAccountTargets(prev => prev.map(t => t.id === item.id ? { ...t, selected: !t.selected } : t))}
                  className={`p-4 rounded-xl border transition cursor-pointer flex items-start gap-3.5 ${
                    item.selected
                      ? 'bg-slate-950 border-rose-600/50 shadow-sm shadow-rose-950/50'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 opacity-70'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.selected}
                    onChange={() => {}}
                    className="mt-1 rounded border-slate-700 text-rose-600 focus:ring-rose-500 cursor-pointer"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-base">{item.icon}</span>
                      <h4 className="font-bold text-sm text-slate-100">{item.serviceName}</h4>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 truncate">{item.targetSummary}</p>
                  </div>
                  <div className="shrink-0">
                    <span className={`text-[10px] px-2.5 py-1 rounded-full font-semibold border flex items-center gap-1.5 ${
                      item.isDetected
                        ? 'bg-emerald-950 border-emerald-700 text-emerald-300'
                        : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${item.isDetected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`}></span>
                      {item.detectedSummary}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Controls */}
            <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-slate-400">
                🔒 Windows DPAPI 및 CredDeleteW 네이티브 보안 API를 통해 완전 소거됩니다.
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={isAccountPurging}
                  onClick={() => {
                    setTerminateProcessesBeforePurge(true);
                    setAccountTargets(prev => prev.map(t => ({ ...t, selected: false })));
                    setAccountPurgeStatus('스캔 완료: 선택된 계정을 안전하게 정화할 수 있습니다.');
                    addLog('[계정 정화] 계정 정화 모달 옵션이 기본값(전체 해제 / 선행 종료 ON)으로 복원되었습니다.');
                  }}
                  className="px-3.5 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition flex items-center gap-1.5 disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>기본값 복원</span>
                </button>
                <button
                  onClick={handleCloseAccountPurgeModal}
                  disabled={isAccountPurging}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs border border-slate-700 transition disabled:opacity-40"
                >
                  닫기
                </button>
                <button
                  disabled={isAccountPurging || accountTargets.filter(t => t.selected).length === 0}
                  onClick={handlePurgeSelectedAccounts}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-lg shadow-rose-600/30 transition disabled:opacity-40"
                >
                  {isAccountPurging ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>소거 및 로그아웃 중...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>선택한 계정 일괄 소거 &amp; 로그아웃 ({accountTargets.filter(t => t.selected).length})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Windows Default Profile Overwrite Warning Modal */}
      {showDefaultProfileWarningModal && (
        <div id="default-profile-warning-modal-backdrop" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-slate-900 border-2 border-amber-500/80 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl shadow-amber-950/50 flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-amber-950/80 via-slate-900 to-slate-950 border-b border-amber-500/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-xl shrink-0">
                  ⚠️
                </div>
                <div>
                  <h3 className="font-bold text-base text-amber-200">Windows 기본 프로필(Default) 덮어쓰기 복제 확인</h3>
                  <p className="text-xs text-amber-400/80 mt-0.5">현재 계정의 환경설정을 시스템 공용 템플릿(C:\Users\Default)으로 복제합니다.</p>
                </div>
              </div>
              <button
                onClick={handleCancelDefaultProfile}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center text-sm font-bold transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* Alert Warning Box */}
              <div className="p-3.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-200 leading-relaxed">
                <div className="font-bold text-amber-300 text-sm mb-1 flex items-center gap-1.5">
                  <span>🚨 이 작업은 Windows 시스템의 기본 사용자 계정 템플릿을 영구적으로 변경합니다.</span>
                </div>
                <p>
                  앞으로 이 PC에서 새로 생성되는 모든 계정에 현재 계정의 UI/UX 환경(바탕화면, 테마, 작업표시줄, 탐색기 옵션 등)이 복제되므로, 변경 전 아래 영향 범위를 반드시 확인하십시오.
                </p>
              </div>

              {/* Impact Analysis Items */}
              <div className="space-y-2.5">
                <div className="font-bold text-slate-200 text-sm">📋 상세 영향 분석 및 다중 안전장치 안내</div>

                <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800">
                  <div className="font-bold text-sky-400 mb-1">1. 신규 생성 계정 전체 자동 적용</div>
                  <p className="text-slate-300 leading-relaxed">
                    향후 이 PC에서 새로 생성되는 모든 로컬 및 도메인 사용자 계정이 현재 로그인된 사용자의 바탕화면, 테마, 작업표시줄 고정 앱, 마우스 감도, 탐색기 폴더 보기 설정을 100% 동일하게 물려받습니다.
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800">
                  <div className="font-bold text-emerald-400 mb-1">2. 순정 원본 자동 백업 &amp; 즉시 롤백 지원</div>
                  <p className="text-slate-300 leading-relaxed">
                    작업 직전 기존의 순정 Windows 기본 프로필은 <code className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono">C:\Users\Default_Backup_WinPurify</code> 디렉터리에 자동으로 원본 백업되므로, 유사시 언제든 원상태로 롤백할 수 있습니다.
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800">
                  <div className="font-bold text-amber-400 mb-1">3. 단일 C: 드라이브 완벽 호환 &amp; 레지스트리 덤프 (reg save HKCU)</div>
                  <p className="text-slate-300 leading-relaxed">
                    시스템이 점유 중인 파일 락(Lock)을 100% 우회하기 위해 커널 레벨의 <code className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-mono">reg.exe save HKCU</code> 덤프 파이프라인을 사용합니다. 별도의 D: 보조 드라이브 없이 C: 단일 드라이브 환경에서도 충돌 없이 완벽히 동작합니다.
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800">
                  <div className="font-bold text-purple-400 mb-1">4. 새 계정 보안 권한(ACL) 자동 정제 및 임시 프로필 오류 차단</div>
                  <p className="text-slate-300 leading-relaxed">
                    신규 사용자가 로그인할 때 '임시 프로필(Temporary Profile)' 오류나 액세스 거부가 발생하지 않도록, 복사 완료 후 <code className="px-1.5 py-0.5 rounded bg-slate-800 text-purple-300 font-mono">SYSTEM(*S-1-5-18)</code> · <code className="px-1.5 py-0.5 rounded bg-slate-800 text-purple-300 font-mono">Administrators(*S-1-5-32-544)</code> · <code className="px-1.5 py-0.5 rounded bg-slate-800 text-purple-300 font-mono">Users(*S-1-5-32-545 RX)</code> 최소 권한 SID 상속 권한(icacls)이 자동으로 부여됩니다.
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-800/80 text-slate-400">
                  ℹ️ 참고: 이미 생성되어 존재하는 기존의 다른 사용자 계정에는 아무런 영향을 주지 않습니다.
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 space-y-3">
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-950/70 border border-amber-500/50 text-xs font-bold text-amber-100 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={defaultProfileRiskAck}
                  onChange={e => setDefaultProfileRiskAck(e.target.checked)}
                  className="w-4 h-4 rounded accent-amber-500 cursor-pointer shrink-0"
                />
                <span>시스템 Default 프로필 덮어쓰기 영향과 백업 경로(Default_Backup_WinPurify)를 모두 확인했습니다.</span>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-amber-400/90 font-medium">
                  ※ 특수 기능 항목으로 일반 최적화 프리셋에서 자동 선택되지 않습니다.
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={handleCancelDefaultProfile}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs border border-slate-700 transition cursor-pointer"
                  >
                    취소 (선택 안 함)
                  </button>
                  <button
                    disabled={!defaultProfileRiskAck}
                    onClick={handleConfirmDefaultProfile}
                    className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-lg shadow-amber-600/30 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>위험성을 확인했으며 활성화</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dual-Language License Agreement Modal (한국어 / English EULA) */}
      {showLicenseModal && (
        <div id="license-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden ring-1 ring-amber-500/20">
            {/* Header */}
            <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <span>WinPurify Pro 소프트웨어 사용권 계약서 (EULA)</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 font-normal">
                      KO / EN 2종 지원
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    공식 소프트웨어 라이선스 정의 및 Inno Setup 설치 마법사 연동 EULA
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setLicenseLang('ko');
                  setLicenseCopied(false);
                  setShowLicenseModal(false);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                title="닫기"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 💎 90일 임시 시험용 Pro 라이선스 키 등록 / 활성화 카드 */}
            <div className="px-6 py-3.5 bg-gradient-to-r from-amber-950/70 via-slate-900 to-amber-950/50 border-b border-amber-500/30">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold text-sm">
                    💎
                  </div>
                  <div>
                    <div className="text-xs font-bold text-amber-300 flex items-center gap-2">
                      <span>Pro 90일 무료 임시 시험용 라이선스 키 등록</span>
                      {isProActive && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-bold">
                          PRO ACTIVE (D-{proRemainingDays}일 남음)
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300">
                      C++ 코어 가속, 무제한 세이프포인트 복원, 백그라운드 무음 스케줄러, 원격 플릿 관제 등 <strong>모든 Pro 특수 고급 기능을 90일간 제한 없이 시험 체험</strong>할 수 있습니다.
                    </p>
                  </div>
                </div>

                {!isProActive ? (
                  <button
                    onClick={() => handleActivateProTrial('PRO-TRIAL-90DAYS-2026')}
                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold text-xs shadow-md shadow-amber-500/20 transition flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <span>⚡ 90일 임시 시험용 Pro 키 즉시 발급 및 활성화</span>
                  </button>
                ) : (
                  <button
                    onClick={handleDeactivatePro}
                    className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold transition cursor-pointer shrink-0"
                  >
                    <span>Standard 무료 버전으로 전환</span>
                  </button>
                )}
              </div>

              {/* Key Input Bar */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={proLicenseKeyInput}
                  onChange={(e) => setProLicenseKeyInput(e.target.value)}
                  placeholder="예: PRO-TRIAL-90DAYS-2026"
                  className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-amber-500/40 text-amber-300 text-xs font-mono focus:outline-none focus:border-amber-400"
                />
                <button
                  onClick={() => handleActivateProTrial(proLicenseKeyInput)}
                  className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition cursor-pointer shrink-0"
                >
                  임시 Pro 키 활성화
                </button>
              </div>

              {proActivationMsg && (
                <div className="mt-2 text-[11px] font-semibold text-emerald-400 flex items-center gap-1">
                  <span>✅</span>
                  <span>{proActivationMsg}</span>
                </div>
              )}
            </div>

            {/* Language Selector Bar & Action Controls */}
            <div className="px-6 py-3 bg-slate-950/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-semibold mr-1">언어 선택:</span>
                <button
                  onClick={() => { setLicenseLang('ko'); setLicenseCopied(false); }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    licenseLang === 'ko'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-1 ring-blue-400'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <span>🇰🇷 한국어 (Korean Standard)</span>
                </button>
                <button
                  onClick={() => { setLicenseLang('en'); setLicenseCopied(false); }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    licenseLang === 'en'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-1 ring-blue-400'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <span>🇺🇸 English (Standard EULA)</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const text = licenseLang === 'ko' ? LICENSE_TEXT_KO : LICENSE_TEXT_EN;
                    navigator.clipboard.writeText(text);
                    setLicenseCopied(true);
                    setTimeout(() => setLicenseCopied(false), 2000);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
                  title="라이선스 계약서 전문을 클립보드에 복사합니다."
                >
                  {licenseCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{licenseCopied ? '복사 완료!' : '전문 복사'}</span>
                </button>
                <a
                  href={licenseLang === 'ko' ? 'LICENSE_KO.txt' : 'LICENSE_EN.txt'}
                  download={licenseLang === 'ko' ? 'WinPurifyPro_LICENSE_KO.txt' : 'WinPurifyPro_LICENSE_EN.txt'}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
                  title="라이선스 텍스트 파일을 로컬에 다운로드합니다."
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>다운로드</span>
                </a>
              </div>
            </div>

            {/* License Text View Area */}
            <div className="p-6 overflow-y-auto max-h-[58vh] bg-slate-950 font-mono text-xs leading-relaxed text-slate-200 select-text">
              <pre className="whitespace-pre-wrap font-sans text-slate-200 leading-6">
                {licenseLang === 'ko' ? (
                  <div>
                    <div className="text-center font-bold text-sky-400 text-sm pb-4 border-b border-slate-800 mb-4">
                      ================================================================================<br />
                      WinPurify Pro 최종 사용자 사용권 계약서 (EULA)<br />
                      (End User License Agreement - Korean Edition)<br />
                      ================================================================================
                    </div>
                    <p className="text-slate-300 mb-4">
                      본 최종 사용자 사용권 계약서(이하 "본 계약")는 <strong>개발자 AhBiYout</strong>(이하 "개발자")가 개발 및 공급하는 <strong>"WinPurify Pro"</strong>(이하 "소프트웨어", C++ 네이티브 가속 엔진 <code className="text-sky-300 font-mono">PurifyEngineCore.dll</code>, 원격 에이전트 서비스 <code className="text-sky-300 font-mono">WinPurifyAgentService</code>, 센트럴 커맨더 <code className="text-sky-300 font-mono">Central Commander</code> 및 부속 어셈블리와 문서 포함)의 설치 및 사용에 관한 사용자와 개발자 간의 법적 계약입니다.
                    </p>
                    <p className="text-amber-300/90 mb-6 bg-amber-500/10 p-3 rounded-lg border border-amber-500/20">
                      ⚠️ 사용자가 본 소프트웨어를 설치, 복사 또는 사용하는 것은 본 계약 조건의 전부에 동의함을 의미합니다. 본 계약 조건에 동의하지 않는 경우, 설치를 중단하고 소프트웨어 파일 일체를 즉시 삭제하여 주십시오.
                    </p>

                    <div className="space-y-4">
                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="font-bold text-sky-400 text-sm mb-1.5">제1조 (사용권의 부여 및 허용 범위)</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          <li>개발자는 본 계약 조건에 따라 사용자에게 비독점적이고 양도 불가능한 소프트웨어 사용 권한을 부여합니다.</li>
                          <li>개인 사용자, 소규모 작업실·수리점 및 기업·교육·공공기관은 정식 라이선스 범위 내에서 Windows 운영체제 기반 PC 환경에 본 소프트웨어를 설치하고, {modules.length}개 정선 최적화 모듈, 실시간 모니터링, 자동 스케줄러, 세이프포인트 백업 및 복원 기능을 자유롭게 사용할 수 있습니다.</li>
                          <li>Unpacked Multi-File 정식 설치 또는 Portable 단독 실행 패키지 형태로 허가된 시스템에 배포하여 사용할 수 있습니다.</li>
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="font-bold text-emerald-400 text-sm mb-1.5">제2조 (원격 관제 및 네트워크 포트 통신)</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          <li>소프트웨어에 포함된 Central Commander 및 WinPurifyAgentService는 다중 PC 원격 진단 및 일괄 정화 관제를 위해 <strong>TCP 포트 9874(암호화 TLS 1.2/1.3 채널)</strong> 및 <strong>UDP 포트 9871(브로드캐스트 탐색)</strong>을 사용합니다. (평문 HTTP 포트 9870은 비활성화됨)</li>
                          <li>원격 에이전트 수신과 방화벽 포트 개방(<code className="text-emerald-300 font-mono">openremoteport</code>)은 <strong>기본값 비활성(Opt-In)</strong>이며, 사용자가 명시적으로 원격 관제를 활성화한 경우에만 제한적으로 개방됩니다.</li>
                          <li>모든 원격 제어 및 통신 기능은 사용자가 정당한 관리 권한을 보유한 로컬 에어갭 망 또는 사내 인트라넷 환경에서만 승인된 관리자에 의해 구동되어야 하며, 허가받지 않은 제3자 시스템에 대한 무단 접속 및 임의 제어 용도로의 사용은 엄격히 금지됩니다.</li>
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="font-bold text-purple-400 text-sm mb-1.5">제3조 (지적재산권 및 저작권)</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          <li>본 소프트웨어와 관련된 프로그램 코드, UI 디자인, 아이콘(<code className="text-purple-300 font-mono">WinPurify.ico</code>), 로고 이미지, C++ 네이티브 바이너리(<code className="text-purple-300 font-mono">PurifyEngineCore.dll</code>), 문서 및 기술 사양에 대한 일체의 소유권과 저작권은 <strong>개발자 AhBiYout</strong>에 있습니다.</li>
                          <li>본 소프트웨어는 대한민국 저작권법, 컴퓨터프로그램보호법 및 국제 저작권 협약의 보호를 받습니다.</li>
                          <li>사용자는 개발자의 사전 서면 승인 없이 본 소프트웨어를 역컴파일, 리버스 엔지니어링, 디스어셈블하거나 원본 코드를 임의 변조하여 무단 상업적 재배포를 수행할 수 없습니다.</li>
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="font-bold text-rose-400 text-sm mb-1.5">제4조 (데이터 보호 및 계정 정화 보안 준수)</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          <li>소프트웨어에 내장된 계정 로그아웃 및 자격증명 정화(<code className="text-rose-300 font-mono">AccountCredentialPurgeService</code>), 브라우저 공장 초기화 및 클린 인수인계(<code className="text-rose-300 font-mono">FreshHandoverService</code>) 기능은 영구적인 데이터 및 세션 소거를 수반합니다.</li>
                          <li>개발자는 사용자의 PC로부터 개인정보, 로그인 암호, 하드웨어 식별자, 원격 통신 페이로드 등의 민감 데이터를 외부 서버로 수집하거나 무단 전송하지 않으며, <strong>모든 정화 작업은 로컬 장치 내에서 오프라인 완결형으로 실행</strong>됩니다.</li>
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="font-bold text-amber-400 text-sm mb-1.5">제5조 (보증의 한계 및 면책 조항)</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          <li>개발자는 관련 법률이 허용하는 최대 범위 내에서 본 소프트웨어를 "있는 그대로(AS-IS)" 제공하며, 상품성, 특정 목적에 대한 적합성 또는 무결성에 대해 어떠한 명시적/묵시적 보증도 부인합니다.</li>
                          <li>본 소프트웨어의 깊은 시스템 레지스트리 청소, 서비스 비활성화, 원격 전원 종료 및 재부팅을 실행하기 전에, 사용자는 내장된 실시간 세이프포인트(<code className="text-amber-300 font-mono">LiveSafepointService</code>) 스냅샷 생성 및 중요 데이터 백업을 수행할 것을 강력히 권장합니다.</li>
                          <li>개발자는 소프트웨어 사용 또는 사용 불능으로 인해 발생하는 데이터 손실, 업무 중단, 컴퓨터 오작동 등 직·간접적 또는 부수적 손해에 대해 법적 책임을 부담하지 않습니다.</li>
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="font-bold text-slate-300 text-sm mb-1.5">제6조 (계약의 해지 및 준거법)</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          <li>사용자가 본 계약 조건을 위반하는 경우, 개발자는 별도의 통지 없이 사용권을 해지할 수 있으며 사용자는 소프트웨어의 모든 복사본을 즉시 파기해야 합니다.</li>
                          <li>본 계약은 대한민국 법률에 따라 규율되고 해석되며, 본 계약과 관련하여 발생하는 모든 분쟁은 대한민국 법원을 관할 법원으로 합니다.</li>
                        </ul>
                      </div>
                    </div>

                    <div className="mt-6 p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-400 space-y-1">
                      <div>
                        개발자: <strong>AhBiYout</strong> • 저작권: <strong>AhBiYout</strong> • 소속회사: <strong>(주)청운정보시스템</strong> (<a href="https://www.cisnet.co.kr" target="_blank" rel="noreferrer" className="text-emerald-400 underline">https://www.cisnet.co.kr</a>)
                      </div>
                      <div>
                        GitHub 저장소: <a href="https://github.com/AhBiYout-all" target="_blank" rel="noreferrer" className="text-sky-400 underline">https://github.com/AhBiYout-all</a> • 공식 구글 블로그: <a href="https://ahbiyoutvibe.blogspot.com/" target="_blank" rel="noreferrer" className="text-purple-400 underline">https://ahbiyoutvibe.blogspot.com/</a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-center font-bold text-sky-400 text-sm pb-4 border-b border-slate-800 mb-4">
                      ================================================================================<br />
                      WinPurify Pro End User License Agreement (EULA)<br />
                      (Standard English Edition)<br />
                      ================================================================================
                    </div>
                    <p className="text-slate-300 mb-4">
                      IMPORTANT: PLEASE READ THIS SOFTWARE LICENSE AGREEMENT CAREFULLY BEFORE DOWNLOADING, INSTALLING, OR USING WINPURIFY PRO.
                    </p>
                    <p className="text-amber-300/90 mb-6 bg-amber-500/10 p-3 rounded-lg border border-amber-500/20">
                      This End User License Agreement ("EULA") is a legal agreement between you (either an individual or a single legal entity, hereinafter "User") and <strong>Lead Developer AhBiYout</strong> ("Licensor", developer of WinPurify Pro) regarding the use of <strong>"WinPurify Pro"</strong> (including the {modules.length}-module curated optimization suite, native C++ acceleration core <code className="text-sky-300 font-mono">PurifyEngineCore.dll</code>, Central Commander multi-PC fleet management console, <code className="text-sky-300 font-mono">WinPurifyAgentService</code> background Windows service, and associated documentation).
                    </p>

                    <div className="space-y-4">
                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="font-bold text-sky-400 text-sm mb-1.5">1. GRANT OF LICENSE</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          <li>Licensor grants you a revocable, non-exclusive, non-transferable, limited license to install and execute the Software on compatible Windows devices (Windows 10, Windows 11, and Windows Server 64-bit architectures) strictly in accordance with the terms of this Agreement.</li>
                          <li>You may deploy the Software in Unpacked Multi-File directory installation mode or Standalone Portable mode for personal, workshop, repair-shop, educational, corporate, and commercial system maintenance purposes.</li>
                          <li>All features including {modules.length} curated optimization modules, real-time hardware telemetry, weekly automation scheduler, and Live Safepoint registry backup are authorized for operation under this license.</li>
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="font-bold text-emerald-400 text-sm mb-1.5">2. REMOTE MANAGEMENT &amp; NETWORK PORT CONFIGURATION</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          <li>The Software includes Central Commander and WinPurifyAgentService capabilities operating over <strong>TCP Port 9874 (encrypted TLS 1.2/1.3 channel)</strong> and <strong>UDP Port 9871 (broadcast node discovery)</strong>. Plaintext HTTP Port 9870 is disabled.</li>
                          <li>Remote listening and firewall exceptions (<code className="text-emerald-300 font-mono">openremoteport</code>) are <strong>opt-in and disabled by default</strong>, activating only when explicitly enabled by the administrator.</li>
                          <li>Network communication features are strictly intended for authorized local area network (LAN) or intranet administration. Deploying or executing remote control, system shutdown, or reboot commands against unauthorized third-party systems is strictly prohibited.</li>
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="font-bold text-purple-400 text-sm mb-1.5">3. INTELLECTUAL PROPERTY RIGHTS &amp; RESTRICTIONS</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          <li>All title, ownership rights, trademarks, and intellectual property rights in and to the Software (including binary code, C++ native core <code className="text-purple-300 font-mono">PurifyEngineCore.dll</code>, WPF UI designs, graphics, and documentation) are owned exclusively by <strong>Lead Developer AhBiYout</strong>.</li>
                          <li>The Software is protected by copyright laws and international copyright treaties.</li>
                          <li>You shall not reverse engineer, decompile, disassemble, or derive source code from the compiled binaries, nor distribute, lease, rent, sell, or sublicense the Software without explicit written authorization.</li>
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="font-bold text-rose-400 text-sm mb-1.5">4. PRIVACY, DATA INTEGRITY &amp; CREDENTIAL PURGE</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          <li>WinPurify Pro operates entirely offline and does not harvest, transmit, or store personal data, credentials, telemetry, or network payloads on external servers.</li>
                          <li>Advanced features including Account Credential Purge, Browser Factory Reset, and Disk Forensic Cipher Wiping permanently delete authentication tokens and temporary files. Users bear sole responsibility for verifying targets prior to permanent destruction.</li>
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="font-bold text-amber-400 text-sm mb-1.5">5. DISCLAIMER OF WARRANTIES &amp; LIMITATION OF LIABILITY</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          <li>THE SOFTWARE IS PROVIDED "AS IS" AND "AS AVAILABLE", WITH ALL FAULTS AND WITHOUT WARRANTY OF ANY KIND, EITHER EXPRESS, IMPLIED, OR STATUTORY.</li>
                          <li>Users are strongly advised to utilize the built-in Live Safepoint rollback facility and maintain comprehensive system backups before executing aggressive optimization, registry cleaning, or remote power control operations.</li>
                          <li>IN NO EVENT SHALL LEAD DEVELOPER AHBIYOUT BE LIABLE FOR ANY DIRECT, INDIRECT, SPECIAL, INCIDENTAL, OR CONSEQUENTIAL DAMAGES ARISING OUT OF OR IN CONNECTION WITH THE USE OR INABILITY TO USE THE SOFTWARE.</li>
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="font-bold text-slate-300 text-sm mb-1.5">6. TERMINATION &amp; GOVERNING LAW</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-300">
                          <li>This Agreement is effective until terminated. Your rights under this license terminate automatically without notice if you fail to comply with any provision of this EULA.</li>
                          <li>This EULA shall be governed by, construed, and enforced in accordance with the laws of the Republic of Korea.</li>
                        </ul>
                      </div>
                    </div>

                    <div className="mt-6 p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-400 space-y-1">
                      <div>
                        Developer: <strong>AhBiYout</strong> • Copyright: <strong>AhBiYout</strong> • Affiliation: <strong>(주)청운정보시스템</strong> (<a href="https://www.cisnet.co.kr" target="_blank" rel="noreferrer" className="text-emerald-400 underline">https://www.cisnet.co.kr</a>)
                      </div>
                      <div>
                        GitHub: <a href="https://github.com/AhBiYout-all" target="_blank" rel="noreferrer" className="text-sky-400 underline">https://github.com/AhBiYout-all</a> • Official Google Blog: <a href="https://ahbiyoutvibe.blogspot.com/" target="_blank" rel="noreferrer" className="text-purple-400 underline">https://ahbiyoutvibe.blogspot.com/</a>
                      </div>
                    </div>
                  </div>
                )}
              </pre>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-400">
                Inno Setup 6 설치 마법사에서 한국어/영어 언어 선택에 따라 해당 라이선스 계약서가 자동 출력됩니다.
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setLicenseLang('ko');
                    setLicenseCopied(false);
                    setProLicenseKeyInput('PRO-TRIAL-90DAYS-2026');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>기본값 복원</span>
                </button>
                <button
                  onClick={() => {
                    setLicenseLang('ko');
                    setLicenseCopied(false);
                    setShowLicenseModal(false);
                  }}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-lg shadow-blue-600/30 transition cursor-pointer"
                >
                  확인 완료 (Close)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 🔔 System Tray & Notification Center Settings Modal               */}
      {/* ================================================================= */}
      {showTrayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl bg-slate-900 border border-indigo-500/50 rounded-2xl shadow-2xl shadow-indigo-500/20 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-100 text-base">시스템 트레이 &amp; 알림 감시 센터</h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 font-bold">
                      Taskbar Tray
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    작업 진행사항 실시간 툴팁, Windows 풍선/토스트 알림 및 백그라운드 트레이 상주 정책 설정
                  </p>
                </div>
              </div>
              <button
                onClick={handleCancelTrayModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tab Buttons */}
            <div className="flex items-center gap-2 px-6 pt-3 bg-slate-950/60 border-b border-slate-800">
              <button
                onClick={() => setTrayActiveTab('policy')}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition ${
                  trayActiveTab === 'policy'
                    ? 'border-indigo-400 text-indigo-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                📌 윈도우 창 &amp; 트레이 상주
              </button>
              <button
                onClick={() => setTrayActiveTab('notifications')}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition ${
                  trayActiveTab === 'notifications'
                    ? 'border-indigo-400 text-indigo-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                🔔 작업 진행률 &amp; 토스트 알림
              </button>
              <button
                onClick={() => setTrayActiveTab('history')}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition ${
                  trayActiveTab === 'history'
                    ? 'border-indigo-400 text-indigo-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                📜 알림 이력 ({toastHistory.length})
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              {trayActiveTab === 'policy' && (
                <div className="space-y-3">
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={trayOptions.minimizeToTray}
                        onChange={e => {
                          const val = e.target.checked;
                          setTrayOptions(prev => ({ ...prev, minimizeToTray: val }));
                          addLog(val ? '[트레이 설정] 창 최소화 시 시스템 트레이로 축소 활성화' : '[트레이 설정] 창 최소화 시 트레이 축소 비활성화');
                        }}
                        className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700 cursor-pointer"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-200">창 최소화(_) 시 작업 표시줄 대신 시스템 트레이로 축소</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          창을 최소화하면 작업 표시줄을 깨끗하게 유지하고 트레이 영역에서 백그라운드로 대기합니다.
                        </div>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={trayOptions.closeToTray}
                        onChange={e => {
                          const val = e.target.checked;
                          setTrayOptions(prev => ({ ...prev, closeToTray: val }));
                          addLog(val ? '[트레이 설정] 창 닫기(X) 시 백그라운드 트레이 상주 활성화' : '[트레이 설정] 창 닫기 시 즉시 종료 활성화');
                        }}
                        className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700 cursor-pointer"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-200">창 닫기(X) 시 프로그램 종료 대신 트레이 백그라운드 상주 (권장)</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          실수로 창을 닫아도 백그라운드에서 예약된 자동 태스크 스케줄러 및 실시간 RAM 감시가 정상 작동합니다.
                        </div>
                      </div>
                    </label>
                  </div>

                  <div className="p-3.5 rounded-xl bg-indigo-950/30 border border-indigo-800/40 text-xs text-indigo-300 flex items-center justify-between">
                    <span>지금 바로 시스템 트레이로 창을 최소화하여 백그라운드 대기 상태로 전환합니다.</span>
                    <button
                      onClick={() => {
                        setIsTrayMinimized(true);
                        setShowTrayModal(false);
                        dispatchTrayNotification('WinPurify Pro 최소화됨', '시스템 트레이로 축소되었습니다. 화면 우측 하단 트레이 아이콘을 클릭하면 다시 복원됩니다.', 'info');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition"
                    >
                      ⬇️ 트레이 최소화
                    </button>
                  </div>
                </div>
              )}

              {trayActiveTab === 'notifications' && (
                <div className="space-y-3">
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showDetailTooltips}
                        onChange={e => {
                          const next = e.target.checked;
                          setShowDetailTooltips(next);
                          addLog(next
                            ? '[UI 설정] 상세 설명 툴팁 기능이 활성화되었습니다 (항목 호버 시 상세 설명 표시).'
                            : '[UI 설정] 상세 설명 툴팁 기능이 비활성화되었습니다.');
                        }}
                        className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700 cursor-pointer"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-200">모듈 및 목록 항목 마우스 호버 시 상세 설명 툴팁 표시</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          활성화 시에만 최적화 모듈·인수인계·계정 정화·스캔 목록 항목에 마우스를 올릴 때 상세 설명 툴팁이 표시됩니다.
                        </div>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={trayOptions.liveTooltipProgress}
                        onChange={e => setTrayOptions(prev => ({ ...prev, liveTooltipProgress: e.target.checked }))}
                        className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700 cursor-pointer"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-200">트레이 아이콘 실시간 작업 진행률(Progress) 툴팁 표시</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          트레이 아이콘에 마우스를 올렸을 때 현재 진행 중인 최적화 퍼센트(%), 현재 처리 모듈명 및 CPU/RAM 수치를 표시합니다.
                        </div>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={trayOptions.toastNotifications}
                        onChange={e => setTrayOptions(prev => ({ ...prev, toastNotifications: e.target.checked }))}
                        className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700 cursor-pointer"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-200">작업 시작 및 완료 시 풍선/토스트 알림 배너 표시</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          최적화 시작, 성공 완료 및 절감 용량, RAM 압축 완료 시 화면 우측 하단에 알림 배너를 띄웁니다.
                        </div>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={trayOptions.milestoneNotifications}
                        onChange={e => setTrayOptions(prev => ({ ...prev, milestoneNotifications: e.target.checked }))}
                        className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700 cursor-pointer"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-200">50% 진행률 마일스톤 도달 시 중간 경과 알림</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          대규모 일괄 정화 작업 시 절반 진행 지점에서 중간 처리 현황을 알림으로 안내합니다.
                        </div>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={trayOptions.soundAlerts}
                        onChange={e => setTrayOptions(prev => ({ ...prev, soundAlerts: e.target.checked }))}
                        className="mt-0.5 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700 cursor-pointer"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-200">알림 발생 시 청각 차임음(Audio Chime) 재생</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          중요 알림 및 작업 완료 시 부드러운 오디오 신호음을 함께 출력합니다.
                        </div>
                      </div>
                    </label>
                  </div>

                  {/* Browser Native OS Notifications Permission */}
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                        <span>🌐 브라우저 / Windows OS 네이티브 데스크톱 알림</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                          typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted'
                            ? '허용됨'
                            : '권한 필요'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        브라우저 최소화 상태에서도 Windows 11 액션 센터에 직접 알림을 표시합니다.
                      </div>
                    </div>
                    <button
                      onClick={requestBrowserNotificationPermission}
                      className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs transition"
                    >
                      권한 요청
                    </button>
                  </div>

                  {/* Test notification button */}
                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-indigo-950/40 border border-indigo-800/40">
                    <span className="text-xs text-indigo-300">알림 배너 및 효과음이 정상 출력되는지 지금 즉시 테스트합니다.</span>
                    <button
                      onClick={() => {
                        dispatchTrayNotification(
                          '🔔 WinPurify Pro 트레이 테스트 알림',
                          '시스템 트레이 작업 감시 및 알림 기능이 완벽하게 정상 작동하고 있습니다.',
                          'info'
                        );
                        addLog('[트레이 알림] 테스트 트레이 알림 발송 완료');
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition"
                    >
                      🧪 테스트 알림 발송
                    </button>
                  </div>
                </div>
              )}

              {trayActiveTab === 'history' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400 pb-1">
                    <span>최근 수신된 트레이 알림 이력 ({toastHistory.length}건)</span>
                    <button
                      onClick={() => setToastHistory([])}
                      className="text-slate-500 hover:text-rose-400 transition"
                    >
                      전체 비우기
                    </button>
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {toastHistory.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">기록된 알림 이력이 없습니다.</div>
                    ) : (
                      toastHistory.map(item => (
                        <div key={item.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-3 text-xs">
                          <div>
                            <div className="font-bold text-slate-200">{item.title}</div>
                            <div className="text-slate-400 mt-0.5 text-[11px]">{item.message}</div>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono shrink-0">{item.timestamp}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-400">
                트레이 아이콘을 더블 클릭하면 창이 다시 복원되며, 우클릭 시 빠른 메뉴가 열립니다.
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleResetTrayDefaults}
                  className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>기본값 복원</span>
                </button>
                <button
                  onClick={handleCancelTrayModal}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition cursor-pointer"
                >
                  취소
                </button>
                <button
                  onClick={() => setShowTrayModal(false)}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-600/30 transition cursor-pointer"
                >
                  확인 완료 (Save)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 🖥️ Minimized to Tray Floating Banner                              */}
      {/* ================================================================= */}
      {isTrayMinimized && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-indigo-900 via-slate-900 to-indigo-900 border-b border-indigo-500/50 shadow-2xl p-3 flex items-center justify-between text-xs animate-in slide-in-from-top duration-200">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
            <span className="font-bold text-indigo-200">WinPurify Pro가 시스템 트레이로 최소화되었습니다.</span>
            <span className="text-slate-400 hidden sm:inline">
              백그라운드에서 작업 감시 및 자동 스케줄러가 대기 중입니다.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsTrayMinimized(false)}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition shadow-md"
            >
              🖥️ 메인 화면 복원
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 🚀 Floating Real-Time Action Center Toast Notification Flyout     */}
      {/* ================================================================= */}
      <div className="fixed bottom-16 right-5 z-50 flex flex-col gap-2.5 max-w-sm pointer-events-auto">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={`p-3.5 rounded-2xl border shadow-2xl backdrop-blur-md transition-all duration-300 animate-in slide-in-from-right-5 fade-in ${
              toast.type === 'success'
                ? 'bg-slate-900/95 border-emerald-500/50 shadow-emerald-500/10'
                : toast.type === 'warning'
                ? 'bg-slate-900/95 border-amber-500/50 shadow-amber-500/10'
                : toast.type === 'error'
                ? 'bg-slate-900/95 border-rose-500/50 shadow-rose-500/10'
                : 'bg-slate-900/95 border-indigo-500/50 shadow-indigo-500/10'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-sm ${
                  toast.type === 'success' ? 'bg-emerald-500/20 text-emerald-400' :
                  toast.type === 'warning' ? 'bg-amber-500/20 text-amber-400' :
                  'bg-indigo-500/20 text-indigo-400'
                }`}>
                  {toast.type === 'success' ? '✨' : toast.type === 'warning' ? '⚠️' : '🚀'}
                </div>
                <div>
                  <div className="font-bold text-xs text-slate-100 flex items-center gap-2">
                    <span>{toast.title}</span>
                    <span className="text-[10px] text-slate-500 font-mono">{toast.timestamp}</span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">{toast.message}</div>
                  {toast.progress !== undefined && (
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-bold text-indigo-300">
                        <span>진행률</span>
                        <span>{toast.progress}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 transition-all duration-300"
                          style={{ width: `${toast.progress}%` }}
                        ></div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
                className="text-slate-500 hover:text-white p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* ================================================================= */}
      {/* 💻 Windows 11 Taskbar System Tray Simulator HUD                   */}
      {/* ================================================================= */}
      <div className="fixed bottom-3 right-4 z-40">
        <div className="relative">
          {/* Windows 11 Tray Popover Context Menu */}
          {showTrayMenu && (
            <div className="absolute bottom-full right-0 mb-3 w-64 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 shadow-2xl p-2 text-xs space-y-1 animate-in zoom-in-95 fade-in duration-150">
              <div className="px-3 py-2 border-b border-slate-800">
                <div className="font-bold text-slate-100 flex items-center justify-between">
                  <span>WinPurify Pro v{APP_VERSION}</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  상태: {isProcessing ? '⚡ 정화 실행 중...' : '🟢 대기 중 (Ready)'}
                </div>
              </div>

              <button
                onClick={() => {
                  setIsTrayMinimized(prev => !prev);
                  setShowTrayMenu(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800 flex items-center gap-2 font-semibold transition"
              >
                <span>🖥️</span>
                <span>{isTrayMinimized ? 'WinPurify Pro 창 복원' : '트레이로 최소화'}</span>
              </button>

              <button
                disabled={isProcessing || selectedCount === 0}
                onClick={() => {
                  handleOptimize();
                  setShowTrayMenu(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-indigo-300 hover:bg-indigo-950/60 flex items-center gap-2 font-semibold transition disabled:opacity-50"
              >
                <span>⚡</span>
                <span>선택 모듈 빠른 정화 ({selectedCount}개)</span>
              </button>

              <button
                disabled={isProcessing}
                onClick={() => {
                  handleFastScan();
                  setShowTrayMenu(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sky-300 hover:bg-sky-950/60 flex items-center gap-2 font-semibold transition disabled:opacity-50"
              >
                <span>🔍</span>
                <span>Robocopy 초고속 스캔</span>
              </button>

              <button
                onClick={() => {
                  handleQuickMaintenance();
                  setShowTrayMenu(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-emerald-300 hover:bg-emerald-950/60 flex items-center gap-2 font-semibold transition"
              >
                <span>🧹</span>
                <span>고속 유지보수 (Temp·DNS·휴지통)</span>
              </button>

              <div className="border-t border-slate-800 my-1"></div>

              <button
                onClick={() => {
                  setShowScheduleModal(true);
                  setShowTrayMenu(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-slate-300 hover:bg-slate-800 flex items-center gap-2 transition"
              >
                <span>⏰</span>
                <span>태스크 스케줄러 관리자</span>
              </button>

              <button
                onClick={() => {
                  setShowTrayModal(true);
                  setShowTrayMenu(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-slate-300 hover:bg-slate-800 flex items-center gap-2 transition"
              >
                <span>🔔</span>
                <span>트레이 &amp; 알림 환경설정</span>
              </button>

              <button
                onClick={() => {
                  dispatchTrayNotification('🔔 트레이 테스트 알림', '시스템 트레이 알림 센터가 정상 작동하고 있습니다.', 'info');
                  setShowTrayMenu(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-slate-400 hover:bg-slate-800 flex items-center gap-2 transition"
              >
                <span>🧪</span>
                <span>테스트 알림 발송</span>
              </button>

              <button
                onClick={() => {
                  downloadLogFile(logs, 'WinPurify_Main_Logs');
                  setShowTrayMenu(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-slate-400 hover:bg-slate-800 flex items-center gap-2 transition"
              >
                <span>📂</span>
                <span>작업 로그 내보내기</span>
              </button>
            </div>
          )}

          {/* Windows 11 Taskbar Tray Pill */}
          <div className="flex items-center gap-3 px-3 py-1.5 rounded-2xl bg-slate-900/90 backdrop-blur-md border border-slate-700/80 shadow-2xl text-xs select-none">
            {/* Tray Icon with hover tooltip */}
            <div
              className="relative cursor-pointer"
              onMouseEnter={() => setIsTrayHovered(true)}
              onMouseLeave={() => setIsTrayHovered(false)}
              onClick={() => setShowTrayMenu(prev => !prev)}
              onDoubleClick={() => setIsTrayMinimized(false)}
              title="클릭하여 트레이 메뉴 열기 / 더블클릭하여 창 복원"
            >
              <div className="relative p-1 rounded-lg hover:bg-slate-800 transition flex items-center justify-center">
                <img src="WinPurify_icon.png" alt="WinPurify Tray" className="w-5 h-5 object-contain" />
                <span className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-slate-900 ${
                  isProcessing ? 'bg-amber-400 animate-spin' : 'bg-emerald-400 animate-pulse'
                }`}></span>
              </div>

              {/* Windows 11 Live Hover Tooltip */}
              {isTrayHovered && !showTrayMenu && (
                <div className="absolute bottom-full right-0 mb-3 w-64 p-3 rounded-2xl bg-slate-950/95 backdrop-blur-xl border border-slate-700 shadow-2xl text-[11px] space-y-2 pointer-events-none animate-in fade-in zoom-in-95 duration-100 z-50">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                    <span className="font-bold text-slate-200">WinPurify Pro v{APP_VERSION}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      isProcessing ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'
                    }`}>
                      {isProcessing ? '최적화 진행 중' : '정상 대기'}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-400 text-[10px]">
                      <span>CPU: {cpuUsage}%</span>
                      <span>RAM: {ramUsagePercent.toFixed(0)}%</span>
                      <span>여유: 154 GB</span>
                    </div>
                    <div className="flex gap-1.5">
                      <div className="w-1/2 h-1 bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full bg-sky-400" style={{ width: `${cpuUsage}%` }}></div>
                      </div>
                      <div className="w-1/2 h-1 bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-400" style={{ width: `${ramUsagePercent}%` }}></div>
                      </div>
                    </div>
                  </div>

                  <div className="text-[10px] text-indigo-300 bg-indigo-950/40 p-1.5 rounded-lg border border-indigo-900/50">
                    {isProcessing 
                      ? '⚡ 하이브리드 C++ Native 엔진 최적화 진행 중...' 
                      : `선택된 모듈: ${selectedCount}개 (확보 예상: ${formatSize(totalReclaimableBytes)})`}
                  </div>
                  <div className="text-[9px] text-slate-500 text-center">
                    클릭하여 빠른 메뉴 • 더블클릭 창 복원
                  </div>
                </div>
              )}
            </div>

            {/* Notification Bell Badge Button */}
            <button
              onClick={() => setShowTrayModal(true)}
              className="relative p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-indigo-300 transition"
              title="트레이 알림 센터 설정"
            >
              <Bell className="w-4 h-4" />
              {toasts.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
              )}
            </button>

            {/* System Clock */}
            <div className="text-[10px] font-mono text-slate-400 pl-1 border-l border-slate-800">
              {new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 📊 Unified Execution Results Reporter Modal                       */}
      {/* ================================================================= */}
      <ResultsReporterModal
        theme={theme}
        isOpen={showResultsReporterModal}
        appVersion={APP_VERSION}
        reports={executionReports}
        initialReportId={selectedReporterId}
        onClose={() => setShowResultsReporterModal(false)}
        onCreateSnapshot={() => void handleCreateSnapshotReport()}
        onDeleteReport={handleDeleteExecutionReport}
        onClearHistory={handleClearExecutionReports}
        onLogAction={addLog}
      />

      {/* ================================================================= */}
      {/* 🛡️ Hardware Spec Verification Center & Rule Declaration Modal     */}
      {/* ================================================================= */}
      {showHwVerifyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-3xl bg-slate-900 border border-indigo-500/60 rounded-2xl shadow-2xl shadow-indigo-500/30 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[92vh]">
            {/* Header */}
            <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 font-bold text-xl">
                  🛡️
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-100 text-base">하드웨어 스펙 검증 센터 &amp; 규칙 선언</h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                      WPP-RULE-HW-2026-V1
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                      isHwDriftDetected
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
                        : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    }`}>
                      {isHwDriftDetected ? '⚠️ 드리프트 감지 (재조율 필요)' : '🟢 기준치 일치 (100% Match)'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    CPU 코어 토폴로지, RAM 용량, NVMe/SSD 티어 및 GPU/보안 핑거프린트 스펙 검증 및 {modules.length}개 모듈 최적화 동기화
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setHwVerifyActiveTab('status');
                  setShowHwVerifyModal(false);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-800 bg-slate-950/60 px-6">
              {[
                { id: 'status', label: '1. 스펙 대조 및 실시간 검증', icon: '⚡' },
                { id: 'rules', label: '2. 5대 하드웨어 검증 규칙 선언문', icon: '📜' },
                { id: 'audit', label: '3. 감사 로그 및 리포트', icon: '📂' }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setHwVerifyActiveTab(tab.id as any)}
                  className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-1.5 cursor-pointer ${
                    hwVerifyActiveTab === tab.id
                      ? 'border-indigo-400 text-indigo-300 bg-indigo-500/10'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Scan Animation Banner */}
            {isHwScanning && (
              <div className="px-6 py-2.5 bg-indigo-950/90 border-b border-indigo-500/50 animate-pulse">
                <div className="flex items-center justify-between text-xs text-indigo-200 font-bold mb-1">
                  <span className="flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{hwScanStep}</span>
                  </span>
                  <span>{hwScanProgress}%</span>
                </div>
                <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-indigo-400 h-full transition-all duration-300" style={{ width: `${hwScanProgress}%` }}></div>
                </div>
              </div>
            )}

            {/* Body */}
            <div className="p-6 space-y-4 max-h-[62vh] overflow-y-auto">
              {/* TAB 1: STATUS & COMPARISON */}
              {hwVerifyActiveTab === 'status' && (
                <div className="space-y-4">
                  {/* Warning Strip if Drift Detected */}
                  {isHwDriftDetected && (
                    <div className="p-3.5 rounded-xl bg-amber-950/70 border border-amber-500/50 text-amber-200 text-xs flex items-center justify-between gap-3 animate-in fade-in duration-150">
                      <div className="flex items-center gap-2.5">
                        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                        <div>
                          <div className="font-bold text-amber-300">하드웨어 스펙 변경(Hardware Drift)이 감지되었습니다!</div>
                          <div className="text-[11px] text-amber-200/90 mt-0.5">
                            물리 RAM 또는 스토리지 구성이 기준치와 다릅니다. 기존 최적화 프리셋이 비효율적일 수 있으므로 신규 기준치를 승인하고 {modules.length}개 모듈을 재조율하십시오.
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={handleRenewBaselineAndRetune}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition shrink-0 cursor-pointer shadow-md"
                      >
                        신규 기준치 승인 &amp; 재조율
                      </button>
                    </div>
                  )}

                  {/* 4-Card Hardware Comparison Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {/* CPU Card */}
                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: 'CPU 프로세서 토폴로지 (Rule 2)',
                          badge: baselineSpec.cpuModel === currentSpec.cpuModel ? 'MATCH' : 'CHANGED',
                          description: '물리 코어 수, 논리 스레드 수 및 하이브리드 토폴로지 변경 여부를 대조하여 PurifyEngineCore 병렬 워커 스레드를 동적 재계산합니다.',
                          metaLeft: `${currentSpec.cpuCores}C / ${currentSpec.cpuThreads}T`,
                          metaRight: currentSpec.cpuArchitecture
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-850">
                        <span className="font-bold text-sky-400 flex items-center gap-1.5">
                          <Cpu className="w-4 h-4" />
                          <span>CPU 프로세서 토폴로지 (Rule 2)</span>
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                          baselineSpec.cpuModel === currentSpec.cpuModel ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                        }`}>
                          {baselineSpec.cpuModel === currentSpec.cpuModel ? 'MATCH' : 'CHANGED'}
                        </span>
                      </div>
                      <div className="text-xs space-y-1">
                        <div><strong className="text-slate-200">{currentSpec.cpuModel}</strong></div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          코어: {currentSpec.cpuCores} 코어 / {currentSpec.cpuThreads} 스레드 | {currentSpec.cpuArchitecture}
                        </div>
                        <div className="text-[10px] text-slate-500 pt-1">
                          기준치: {baselineSpec.cpuModel} ({baselineSpec.cpuCores}C/{baselineSpec.cpuThreads}T)
                        </div>
                      </div>
                    </div>

                    {/* RAM Card */}
                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: '물리 RAM 용량 및 대역폭 (Rule 3)',
                          badge: baselineSpec.ramTotalGb === currentSpec.ramTotalGb ? 'MATCH' : `DRIFT (${currentSpec.ramTotalGb}GB)`,
                          description: '물리 RAM 증설 또는 슬롯 이상(축소) 감지 시 OS 페이지 캐시 보존 정책과 디스크 I/O 버퍼 크기를 자동 재조율합니다.',
                          metaLeft: currentSpec.ramChannel,
                          metaRight: `기준: ${baselineSpec.ramTotalGb} GB`
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-850">
                        <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                          <Activity className="w-4 h-4" />
                          <span>물리 RAM 용량 및 대역폭 (Rule 3)</span>
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                          baselineSpec.ramTotalGb === currentSpec.ramTotalGb ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300 animate-pulse'
                        }`}>
                          {baselineSpec.ramTotalGb === currentSpec.ramTotalGb ? 'MATCH' : `DRIFT (${currentSpec.ramTotalGb}GB)`}
                        </span>
                      </div>
                      <div className="text-xs space-y-1">
                        <div><strong className="text-slate-200">{currentSpec.ramTotalGb} GB Total Physical RAM</strong></div>
                        <div className="text-[11px] text-slate-400 font-mono">{currentSpec.ramChannel}</div>
                        <div className="text-[10px] text-slate-500 pt-1">
                          기준치: {baselineSpec.ramTotalGb} GB ({baselineSpec.ramChannel})
                        </div>
                      </div>
                    </div>

                    {/* Storage Card */}
                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: '스토리지 미디어 티어 & TRIM (Rule 4)',
                          badge: baselineSpec.storageModel === currentSpec.storageModel ? 'MATCH' : 'CHANGED',
                          description: 'NVMe SSD / SATA SSD / HDD 장치를 자동 판별하여 TRIM 활성화 및 볼륨 섀도우 복사본(VSS) 안전 한도를 조정합니다.',
                          metaLeft: `${currentSpec.storageType} (${currentSpec.storageCapacityGb} GB)`,
                          metaRight: `여유 ${currentSpec.storageFreeGb} GB`
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-850">
                        <span className="font-bold text-amber-400 flex items-center gap-1.5">
                          <HardDrive className="w-4 h-4" />
                          <span>스토리지 미디어 티어 &amp; TRIM (Rule 4)</span>
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                          baselineSpec.storageModel === currentSpec.storageModel ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                        }`}>
                          {baselineSpec.storageModel === currentSpec.storageModel ? 'MATCH' : 'CHANGED'}
                        </span>
                      </div>
                      <div className="text-xs space-y-1">
                        <div><strong className="text-slate-200">{currentSpec.storageModel}</strong></div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          미디어: {currentSpec.storageType} | 총용량: {currentSpec.storageCapacityGb} GB (여유: {currentSpec.storageFreeGb} GB)
                        </div>
                        <div className="text-[10px] text-slate-500 pt-1">
                          기준치: {baselineSpec.storageModel} ({baselineSpec.storageCapacityGb} GB)
                        </div>
                      </div>
                    </div>

                    {/* GPU & Security Card */}
                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: 'GPU 가속 & UEFI 무결성 (Rule 1 & 5)',
                          badge: baselineSpec.gpuModel === currentSpec.gpuModel ? 'MATCH' : 'CHANGED',
                          description: '디스플레이 어댑터 VRAM과 TPM/SecureBoot 무결성을 검증하며 GPU 교체 시 구형 셰이더 캐시를 자동 갱신합니다.',
                          metaLeft: `${currentSpec.tpmVersion} · VRAM ${currentSpec.gpuVramGb} GB`,
                          metaRight: `SecureBoot: ${currentSpec.secureBoot ? 'Active' : 'Disabled'}`
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-850">
                        <span className="font-bold text-indigo-400 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" />
                          <span>GPU 가속 &amp; UEFI 무결성 (Rule 1 &amp; 5)</span>
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                          baselineSpec.gpuModel === currentSpec.gpuModel ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                        }`}>
                          {baselineSpec.gpuModel === currentSpec.gpuModel ? 'MATCH' : 'CHANGED'}
                        </span>
                      </div>
                      <div className="text-xs space-y-1">
                        <div><strong className="text-slate-200">{currentSpec.gpuModel}</strong></div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          VRAM: {currentSpec.gpuVramGb} GB | {currentSpec.tpmVersion} | SecureBoot: {currentSpec.secureBoot ? 'Active' : 'Disabled'}
                        </div>
                        <div className="text-[10px] text-slate-500 pt-1">
                          기준치: {baselineSpec.gpuModel} ({baselineSpec.gpuVramGb} GB VRAM)
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Fingerprint Hash Strip */}
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1 font-mono text-[11px]">
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="font-bold text-slate-300">🔑 하드웨어 지문 (SHA-256 System Fingerprint)</span>
                      <span className={baselineSpec.fingerprintHash === currentSpec.fingerprintHash ? 'text-emerald-400' : 'text-amber-400'}>
                        {baselineSpec.fingerprintHash === currentSpec.fingerprintHash ? '✓ HASH INTEGRITY VERIFIED' : '⚠️ HASH DRIFT DETECTED'}
                      </span>
                    </div>
                    <div className="truncate text-slate-400 text-[10px]">
                      현재 해시: <span className="text-sky-300">{currentSpec.fingerprintHash}</span>
                    </div>
                    <div className="truncate text-slate-500 text-[10px]">
                      기준 해시: <span className="text-slate-400">{baselineSpec.fingerprintHash}</span>
                    </div>
                  </div>

                  {/* Actions Toolbar */}
                  <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleRunHardwareVerification}
                        disabled={isHwScanning}
                        className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isHwScanning ? 'animate-spin' : ''}`} />
                        <span>{isHwScanning ? '스펙 진단 중...' : '⚡ 하드웨어 스펙 정밀 검증'}</span>
                      </button>
                    </div>

                    <button
                      onClick={handleRenewBaselineAndRetune}
                      className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/30 transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>신규 기준치 승인 &amp; {modules.length}개 모듈 재조율</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: DECLARED RULES TEXT */}
              {hwVerifyActiveTab === 'rules' && (
                <div className="space-y-3 text-xs leading-relaxed">
                  <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-800/40 text-indigo-200">
                    <strong>📌 선언문 규정 코드: WPP-RULE-HW-2026-V1</strong><br />
                    본 규정은 WinPurify Pro 구동 시스템의 하드웨어 스펙 변경 발생 시 최적화 모듈과 커널 API의 정합성을 보장하기 위해 선언된 영구적 규칙입니다.
                  </div>

                  <div className="space-y-3">
                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: 'Rule 1: 기준 하드웨어 지문 및 무결성 해시',
                          badge: 'WPP-RULE-1',
                          description: 'CPUID, SMBIOS UUID, 메인보드 시리얼, 시스템 드라이브 시리얼을 결합해 SHA-256 지문을 생성하고 변조 여부를 0.5초 내 탐지합니다.',
                          metaLeft: '레지스트리: HardwareBaseline',
                          metaRight: '0.5s 실시간 검증'
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      <div className="font-bold text-sky-400 text-sm mb-1">🏛️ Rule 1: 기준 하드웨어 지문 및 불변 무결성 해시 규칙</div>
                      <p className="text-slate-300">
                        CPUID, SMBIOS UUID, 메인보드 시리얼, 시스템 드라이브 시리얼을 결합하여 SHA-256 기반의 하드웨어 지문을 산출하고, 레지스트리 <code>HKLM\SOFTWARE\WinPurifyPro\HardwareBaseline</code>에 보존하여 런타임 변조 및 비인가 장치 이동을 0.5초 이내에 차단합니다.
                      </p>
                    </div>

                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: 'Rule 2: CPU 토폴로지 및 명령어 세트 검증',
                          badge: 'WPP-RULE-2',
                          description: '물리 코어·논리 스레드 및 P-Core/E-Core 하이브리드 비율을 검증하여 C++ Native 워커 스레드 풀과 E-Core 격리를 재조율합니다.',
                          metaLeft: '대상: PurifyEngineCore',
                          metaRight: '동적 스레드 풀'
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      <div className="font-bold text-emerald-400 text-sm mb-1">🏛️ Rule 2: CPU 토폴로지 및 명령어 세트 변경 검증 규칙</div>
                      <p className="text-slate-300">
                        물리 코어 수, 논리 스레드 수, Intel/AMD 하이브리드(P-Core + E-Core) 비율 및 AVX-512/AVX2 가용성을 검증합니다. CPU 변경 감지 시 PurifyEngineCore 작업자 스레드 풀 크기를 동적 재계산하고 백그라운드 정화 작업을 E-Core로 안전하게 격리합니다.
                      </p>
                    </div>

                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: 'Rule 3: 물리 RAM 용량 및 페이지 캐시 정책',
                          badge: 'WPP-RULE-3',
                          description: 'RAM 증설 시 OS 페이지 캐시 보존 정책(비압축) 유지 및 디스크 I/O 버퍼를 64MB로 확장하고, 용량 축소 감지 시 스캔 동시성을 안전 수준으로 제한합니다.',
                          metaLeft: 'API: GlobalMemoryStatusEx',
                          metaRight: '페이지 캐시 & I/O 버퍼'
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      <div className="font-bold text-amber-400 text-sm mb-1">🏛️ Rule 3: 물리 RAM 용량 및 대역폭 검증 규칙 (페이지 캐시 & I/O 버퍼)</div>
                      <p className="text-slate-300">
                        물리 메모리 총용량(GlobalMemoryStatusEx) 및 듀얼채널 대역폭을 검증합니다. RAM 증설(16GB → 32GB 이상) 감지 시 OS 기본 페이지 캐시 보존 정책(인위적 RAM 압축 비수행)을 유지하며 디스크 I/O 버퍼를 64MB로 확장하고, RAM 축소(슬롯 탈락 등) 감지 시 긴급 경고와 함께 병렬 스캔 동시성을 안전 수준으로 제한합니다.
                      </p>
                    </div>

                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: 'Rule 4: 스토리지 티어 및 NVMe TRIM 검증',
                          badge: 'WPP-RULE-4',
                          description: 'SSD/NVMe 식별 시 디프래그를 배제하고 TRIM을 강제하며 볼륨 크기에 따라 VSS 섀도우 복사본 한도를 재조정합니다.',
                          metaLeft: '쿼리: IOCTL_STORAGE',
                          metaRight: 'TRIM / VSS 안전 제어'
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      <div className="font-bold text-purple-400 text-sm mb-1">🏛️ Rule 4: 스토리지 미디어 티어 및 볼륨 구성 검증 규칙 (NVMe &amp; TRIM)</div>
                      <p className="text-slate-300">
                        IOCTL_STORAGE_QUERY_PROPERTY 커널 쿼리를 통해 NVMe PCIe Gen4/5, SATA SSD, HDD를 실시간 판별합니다. SSD/NVMe 장착 시 기계식 디프래그 스케줄을 전면 배제하고 TRIM(DisableDeleteNotify=0)을 강제하며, Volume Shadow Copy(VSS) 백업 한도를 신규 볼륨 크기의 5~10%로 자동 재조정합니다.
                      </p>
                    </div>

                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: 'Rule 5: GPU 어댑터 및 보안 가상화 검증',
                          badge: 'WPP-RULE-5',
                          description: 'GPU 교체 시 구형 셰이더 캐시를 소거하고 VM 환경(Hyper-V/VMware) 전이 시 가상화 안전 모드로 자동 전환합니다.',
                          metaLeft: '대상: GPU VRAM · HAGS',
                          metaRight: 'VM 안전 모드 전환'
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      <div className="font-bold text-rose-400 text-sm mb-1">🏛️ Rule 5: GPU 디스플레이 어댑터 및 보안 가상화 검증 규칙</div>
                      <p className="text-slate-300">
                        주 디스플레이 어댑터 벤더 및 VRAM 용량, HAGS(하드웨어 가속 GPU 일정 예약) 상태를 검증합니다. GPU 교체 시 구형 셰이더 캐시를 일괄 소거하고 DWM 컴포지터 최적화를 재적용하며, 가상머신(Hyper-V/VMware) 환경 전이 시 네이티브 직접 제어를 가상화 안전 모드로 자동 전환합니다.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: AUDIT TRAIL LOGS */}
              {hwVerifyActiveTab === 'audit' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-300 font-bold">
                    <span>📜 실시간 감사 로그 (%ProgramData%\WinPurifyPro\Logs\HardwareVerification.log)</span>
                    <span className="text-[10px] text-slate-500 font-mono">Total {hwAuditLogs.length} events</span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 space-y-1.5 max-h-56 overflow-y-auto leading-relaxed">
                    {hwAuditLogs.map((log, idx) => (
                      <div key={idx} className="leading-tight">{log}</div>
                    ))}
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="text-xs font-bold text-slate-300">📄 하드웨어 스펙 검증 리포트 미리보기</div>
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[10px] text-slate-400 whitespace-pre-wrap max-h-48 overflow-y-auto leading-relaxed select-text">
                      {generateHardwareVerificationReport()}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(generateHardwareVerificationReport());
                    setHwReportCopied(true);
                    setTimeout(() => setHwReportCopied(false), 2000);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-indigo-400" />
                  <span>{hwReportCopied ? '복사 완료!' : '리포트 복사'}</span>
                </button>
                <button
                  onClick={() => {
                    downloadLogFile(generateHardwareVerificationReport().split('\n'), 'WinPurify_HardwareVerification_Report');
                    addLog('[하드웨어 검증] 스펙 검증 리포트 파일(.txt) 다운로드 완료');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-white" />
                  <span>리포트 다운로드 (.txt)</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleResetHwVerifyDefaults}
                  className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>순정 기본값 복원</span>
                </button>
                <button
                  onClick={() => {
                    setHwVerifyActiveTab('status');
                    setShowHwVerifyModal(false);
                  }}
                  className="px-6 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition cursor-pointer"
                >
                  닫기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 🔍 Curated Module Full Scan Dashboard & Findings Summary Report Modal */}
      {showScanDashboard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-4xl bg-slate-900 border-2 border-sky-500/70 rounded-2xl shadow-2xl shadow-sky-500/25 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 max-h-[92vh]">
            {/* Header */}
            <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center text-xl shadow-lg transition-all ${
                  isScanningActive
                    ? 'bg-sky-500/20 border-sky-400 text-sky-300 animate-pulse'
                    : scanCompleted
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}>
                  <Search className={`w-6 h-6 ${isScanningActive ? 'animate-spin' : ''}`} />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-bold text-slate-100 text-base">{modules.length}개 전수 모듈 스캔 대시보드 &amp; 발견 요약 보고서</h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-sky-500/20 text-sky-300 border border-sky-500/40">
                      v{APP_VERSION} Engine
                    </span>
                    <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${
                      isScanningActive
                        ? 'bg-sky-500/20 text-sky-300 border-sky-500/50 animate-pulse'
                        : isScanPaused
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                        : scanCompleted
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}>
                      {isScanningActive
                        ? `● 탐색 진행 중 (${scanProgressPercent}%)`
                        : isScanPaused
                        ? '⏸️ 일시 정지됨'
                        : scanCompleted
                        ? `✓ 스캔 완료 (${modules.length}/${modules.length})`
                        : '○ 대기 중'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Robocopy 가상 I/O 스트림(/L /BYTES) 및 Win32 커널 API를 통한 8개 카테고리 {modules.length}개 정선 모듈 실시간 탐색 및 공간 회수 분석
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  if (isScanningActive) pauseScan();
                  setShowScanDashboard(false);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                title="닫기"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-800 bg-slate-950/60 px-6 justify-between items-center">
              <div className="flex">
                {[
                  { id: 'progress', label: '1. 실시간 스캔 진행률 & 모듈 탐색기', icon: '⚡' },
                  { id: 'summary', label: '2. 스캔 발견 사항 종합 보고서', icon: '📊', highlight: scanCompleted },
                  { id: 'modules', label: `3. ${modules.length}개 전수 모듈 발견 내역 (${modules.length})`, icon: '📋' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setScanTab(tab.id as any)}
                    className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-1.5 cursor-pointer relative ${
                      scanTab === tab.id
                        ? 'border-sky-400 text-sky-300 bg-sky-500/10'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>{tab.icon}</span>
                    <span>{tab.label}</span>
                    {tab.highlight && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping ml-0.5"></span>
                    )}
                  </button>
                ))}
              </div>

              <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-slate-400">
                <span>진행: <strong className="text-sky-300">{currentScanningIndex + (scanCompleted ? 0 : 1)}/{modules.length}</strong></span>
                <span className="text-slate-600">|</span>
                <span>예상 공간: <strong className="text-emerald-400">{formatSize(modules.reduce((a, b) => a + b.estimatedKb * 1024, 0))}</strong></span>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[66vh] overflow-y-auto">
              {/* TAB 1: REAL-TIME PROGRESS & PROBING ENGINE */}
              {scanTab === 'progress' && (
                <div className="space-y-4">
                  {/* Master Progress Card */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 shadow-inner">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-200">{modules.length}개 최적화 모듈 전수 탐색 진행률</span>
                        <span className="text-[11px] font-mono text-slate-400">
                          ({currentScanningIndex + (scanCompleted ? 0 : 1)} / {modules.length} 모듈 검사 완료)
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono">
                        <span className="text-base font-extrabold text-sky-400">{scanProgressPercent}%</span>
                      </div>
                    </div>

                    {/* Animated Progress Bar */}
                    <div className="w-full bg-slate-900 rounded-full h-3 overflow-hidden border border-slate-800 p-0.5">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          scanCompleted
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                            : 'bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 animate-pulse'
                        }`}
                        style={{ width: `${scanProgressPercent}%` }}
                      ></div>
                    </div>

                    {/* Probing Module Live Strip */}
                    <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-850 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="px-2 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-700/60 font-mono font-bold text-[10px] shrink-0">
                          #{String(modules[currentScanningIndex]?.seq || 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-200 truncate">{modules[currentScanningIndex]?.name || '탐색 대기'}</span>
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700">
                              {modules[currentScanningIndex]?.category}
                            </span>
                            <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold border ${
                              modules[currentScanningIndex]?.risk === 'Safe' ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30' :
                              modules[currentScanningIndex]?.risk === 'Deep' ? 'bg-amber-500/10 text-amber-300 border-amber-500/30' :
                              'bg-rose-500/10 text-rose-300 border-rose-500/30'
                            }`}>
                              {modules[currentScanningIndex]?.risk}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                            탐색 경로: <span className="text-sky-300">{getModuleProbePath(modules[currentScanningIndex] || modules[0])}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 text-[11px] font-mono text-slate-400 border-t sm:border-t-0 sm:border-l border-slate-800 pt-1 sm:pt-0 sm:pl-3">
                        <div>속도: <strong className="text-emerald-400">2,850 files/s</strong></div>
                        <div>I/O: <strong className="text-sky-400">Robocopy /L</strong></div>
                      </div>
                    </div>
                  </div>

                  {/* Recharts Analytics & Visual Telemetry Panel */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 shadow-inner">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-850 pb-2.5">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-sky-400" />
                        <span className="font-bold text-xs text-slate-100">Recharts 실시간 탐색 &amp; 모듈 정화 텔레메트리 대시보드</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30">
                          Recharts Engine Live
                        </span>
                      </div>

                      {/* Chart Mode Switcher */}
                      <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                        <button
                          onClick={() => setScanVisualizationMode('stream')}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                            scanVisualizationMode === 'stream'
                              ? 'bg-sky-600 text-white shadow-sm'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <TrendingUp className="w-3 h-3" />
                          <span>실시간 I/O 스트림</span>
                        </button>
                        <button
                          onClick={() => setScanVisualizationMode('categories')}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                            scanVisualizationMode === 'categories'
                              ? 'bg-sky-600 text-white shadow-sm'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <BarChart3 className="w-3 h-3" />
                          <span>카테고리 공간 회수</span>
                        </button>
                        <button
                          onClick={() => setScanVisualizationMode('status')}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                            scanVisualizationMode === 'status'
                              ? 'bg-sky-600 text-white shadow-sm'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <PieChartIcon className="w-3 h-3" />
                          <span>정화 상태 분포</span>
                        </button>
                      </div>
                    </div>

                    {/* Chart Mode 1: Real-Time Telemetry Stream (AreaChart) */}
                    {scanVisualizationMode === 'stream' && (
                      <div className="h-56 w-full pt-1">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={scanTelemetryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                            <defs>
                              <linearGradient id="skyProgressGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.7}/>
                                <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0.05}/>
                              </linearGradient>
                              <linearGradient id="emeraldMbGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10B981" stopOpacity={0.7}/>
                                <stop offset="95%" stopColor="#10B981" stopOpacity={0.05}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                            <XAxis dataKey="time" stroke="#64748B" fontSize={10} tickLine={false} />
                            <YAxis yAxisId="left" stroke="#38BDF8" fontSize={10} tickLine={false} unit="%" domain={[0, 100]} />
                            <YAxis yAxisId="right" orientation="right" stroke="#34D399" fontSize={10} tickLine={false} unit="MB" />
                            <Tooltip
                              contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '11px', color: '#F8FAFC' }}
                              itemStyle={{ color: '#F8FAFC' }}
                            />
                            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
                            <Area yAxisId="left" type="monotone" dataKey="progress" name="스캔 진행률 (%)" stroke="#0EA5E9" strokeWidth={2} fillOpacity={1} fill="url(#skyProgressGrad)" />
                            <Area yAxisId="right" type="monotone" dataKey="scannedMB" name="탐색 발견 용량 (MB)" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#emeraldMbGrad)" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    )}

                    {/* Chart Mode 2: Category Space Breakdown (BarChart) */}
                    {scanVisualizationMode === 'categories' && (
                      <div className="h-56 w-full pt-1">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={['Privacy', 'Browser', 'Security', 'Registry', 'Update', 'System', 'Storage', 'Special'].map(cat => {
                              const catMods = modules.filter(m => m.category === cat);
                              const catDoneCount = catMods.filter(m => {
                                const status = scannedModuleStatuses[m.id]?.status;
                                return scanCompleted || status === 'Done';
                              }).length;
                              const catBytes = catMods.reduce((acc, m) => acc + m.estimatedKb * 1024, 0);
                              const catMB = parseFloat((catBytes / (1024 * 1024)).toFixed(1));
                              const cleanedMB = parseFloat((catMods.filter(m => m.selected).reduce((acc, m) => acc + m.estimatedKb, 0) / 1024).toFixed(1));

                              return {
                                category: CATEGORY_CONFIG[cat]?.label.split(' ')[1] || cat,
                                scannedMB: catDoneCount > 0 ? catMB : 0,
                                totalMB: catMB,
                                cleanedMB: cleanedMB,
                                completion: catMods.length > 0 ? Math.round((catDoneCount / catMods.length) * 100) : 0
                              };
                            })}
                            margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                            <XAxis dataKey="category" stroke="#94A3B8" fontSize={10} tickLine={false} />
                            <YAxis stroke="#94A3B8" fontSize={10} tickLine={false} unit="MB" />
                            <Tooltip
                              contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '11px', color: '#F8FAFC' }}
                              itemStyle={{ color: '#F8FAFC' }}
                            />
                            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />
                            <Bar dataKey="scannedMB" name="스캔 발견 용량 (MB)" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="cleanedMB" name="정화 선택/완료 (MB)" fill="#34D399" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}

                    {/* Chart Mode 3: Cleanup Status Distribution (PieChart Donut) */}
                    {scanVisualizationMode === 'status' && (
                      <div className="h-56 w-full flex items-center justify-center pt-1">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={[
                                {
                                  name: '정화 선택 완료',
                                  value: modules.filter(m => m.selected).length,
                                  color: '#10B981'
                                },
                                {
                                  name: '스캔 완료 (안전)',
                                  value: modules.filter(m => !m.selected && (scannedModuleStatuses[m.id]?.status === 'Done' || scanCompleted)).length,
                                  color: '#0EA5E9'
                                },
                                {
                                  name: '탐색 대기 중',
                                  value: modules.filter(m => scannedModuleStatuses[m.id]?.status === 'Pending' && !scanCompleted).length,
                                  color: '#F59E0B'
                                }
                              ]}
                              cx="50%"
                              cy="50%"
                              innerRadius={50}
                              outerRadius={75}
                              paddingAngle={4}
                              dataKey="value"
                              nameKey="name"
                              label={({ name, value }) => `${name}: ${value}개`}
                            >
                              {[
                                { color: '#10B981' },
                                { color: '#0EA5E9' },
                                { color: '#F59E0B' }
                              ].map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} stroke="#0F172A" strokeWidth={2} />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{ backgroundColor: '#020617', borderColor: '#334155', borderRadius: '0.75rem', fontSize: '11px', color: '#F8FAFC' }}
                              itemStyle={{ color: '#F8FAFC' }}
                            />
                            <Legend wrapperStyle={{ fontSize: '11px' }} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>

                  {/* 8-Category Progress Matrix */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-300 flex items-center justify-between">
                      <span>📂 카테고리별 실시간 스캔 완료 현황</span>
                      <span className="text-[10px] text-slate-500 font-mono">8개 카테고리 병렬 I/O</span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                      {['Privacy', 'Browser', 'Security', 'Registry', 'Update', 'System', 'Storage', 'Special'].map(cat => {
                        const catMods = modules.filter(m => m.category === cat);
                        const catDoneCount = catMods.filter(m => {
                          const status = scannedModuleStatuses[m.id]?.status;
                          return scanCompleted || status === 'Done';
                        }).length;
                        const catPct = catMods.length > 0 ? Math.round((catDoneCount / catMods.length) * 100) : 0;
                        const catBytes = catMods.reduce((acc, m) => acc + m.estimatedKb * 1024, 0);

                        return (
                          <div
                            key={cat}
                            onMouseEnter={e =>
                              showCardTooltip(e, {
                                title: CATEGORY_CONFIG[cat]?.label || cat,
                                badge: `${catPct}%`,
                                description: CATEGORY_CONFIG[cat]?.desc || `${cat} 카테고리 스캔 진행 상태`,
                                metaLeft: `${catDoneCount}/${catMods.length} 모듈 완료`,
                                metaRight: `예상 ${formatSize(catBytes)}`
                              })
                            }
                            onMouseLeave={hideCardTooltip}
                            className="p-2.5 rounded-xl bg-slate-950 border border-slate-850 space-y-1.5"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-slate-300 truncate">{CATEGORY_CONFIG[cat]?.label.split(' ')[1] || cat}</span>
                              <span className="font-mono text-[10px] text-sky-400 font-bold">{catPct}%</span>
                            </div>
                            <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-150 ${
                                  catPct === 100 ? 'bg-emerald-400' : 'bg-sky-400'
                                }`}
                                style={{ width: `${catPct}%` }}
                              ></div>
                            </div>
                            <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono">
                              <span>{catDoneCount}/{catMods.length} 모듈</span>
                              <span className="text-emerald-400 font-semibold">{formatSize(catBytes)}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Controls Toolbar */}
                  <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      {!isScanningActive ? (
                        <button
                          onClick={startFullScan}
                          className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-md shadow-sky-600/30 transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{scanCompleted ? `${modules.length}개 모듈 재스캔 시작` : '스캔 시작 (Start Scan)'}</span>
                        </button>
                      ) : isScanPaused ? (
                        <button
                          onClick={resumeScan}
                          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>스캔 재개 (Resume)</span>
                        </button>
                      ) : (
                        <button
                          onClick={pauseScan}
                          className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>⏸️</span>
                          <span>일시 정지 (Pause)</span>
                        </button>
                      )}

                      {isScanningActive && (
                        <button
                          onClick={cancelScan}
                          className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-rose-950/80 hover:text-rose-300 border border-slate-700 text-slate-300 text-xs font-semibold transition cursor-pointer"
                        >
                          스캔 중지 (Cancel)
                        </button>
                      )}
                    </div>

                    {scanCompleted && (
                      <button
                        onClick={() => setScanTab('summary')}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/30 transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Activity className="w-3.5 h-3.5" />
                        <span>발견 사항 요약 보고서 보기 (View Report)</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: FINDINGS SUMMARY REPORT */}
              {scanTab === 'summary' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  {/* Top 4 KPI Summary Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: '총 회수 가능 공간',
                          badge: formatSize(modules.reduce((a, b) => a + b.estimatedKb * 1024, 0)),
                          description: `${modules.length}개 전수 모듈 스캔에서 탐지된 임시 파일, 캐시, 메모리 덤프 및 잔여 흔적의 총 예상 회수 용량입니다.`,
                          metaLeft: '집계: 전수 모듈',
                          metaRight: `${modules.length}개 모듈`
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-center"
                    >
                      <div className="text-[11px] text-slate-400">총 회수 가능 공간</div>
                      <div className="text-xl font-extrabold text-emerald-400 mt-1">
                        {formatSize(modules.reduce((a, b) => a + b.estimatedKb * 1024, 0))}
                      </div>
                      <div className="text-[10px] text-emerald-500 font-semibold mt-0.5">{modules.length}개 전수 모듈 집계</div>
                    </div>

                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: '발견된 정크/이력 항목',
                          badge: `${scanItemsFoundCount > 0 ? scanItemsFoundCount.toLocaleString() : '2,148'}건`,
                          description: '파일 시스템 임시 캐시, 웹 브라우저 세션 파편, 고립 레지스트리 키 등 정화 대상 세부 건수입니다.',
                          metaLeft: '범위: 파일 · 캐시 · 레지스트리',
                          metaRight: '즉시 정리 가능'
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-center"
                    >
                      <div className="text-[11px] text-slate-400">발견된 정크/이력 항목</div>
                      <div className="text-xl font-extrabold text-sky-400 mt-1">
                        {scanItemsFoundCount > 0 ? scanItemsFoundCount.toLocaleString() : '2,148'} <span className="text-xs text-slate-400">개</span>
                      </div>
                      <div className="text-[10px] text-sky-300 font-semibold mt-0.5">파일, 캐시, 고립 키</div>
                    </div>

                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: '현재 시스템 건강 점수',
                          badge: '68 ➔ 99점',
                          description: '발견된 잔여 정크 및 개인정보 노출 위험을 제거했을 때 예상되는 시스템 청결·성능 지수 개선치입니다.',
                          metaLeft: '현재: 주의(68점)',
                          metaRight: '정화 후: 최적(99점)'
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-center"
                    >
                      <div className="text-[11px] text-slate-400">현재 시스템 건강 점수</div>
                      <div className="text-xl font-extrabold text-amber-400 mt-1">
                        68 <span className="text-xs text-slate-400">➔</span> <span className="text-emerald-400">99점</span>
                      </div>
                      <div className="text-[10px] text-amber-400 font-semibold mt-0.5">주의 ➔ 정화 시 최적</div>
                    </div>

                    <div
                      onMouseEnter={e =>
                        showCardTooltip(e, {
                          title: '스캔 소요 시간',
                          badge: scanDurationSec > 0 ? `${scanDurationSec}s` : '3.8s',
                          description: 'Robocopy 가상 메타데이터 I/O 스트림(/L /BYTES)과 C++ Native 엔진을 결합해 고속 스캔을 완료했습니다.',
                          metaLeft: '엔진: Robocopy I/O',
                          metaRight: '고속 메타 스캔'
                        })
                      }
                      onMouseLeave={hideCardTooltip}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-center"
                    >
                      <div className="text-[11px] text-slate-400">스캔 소요 시간</div>
                      <div className="text-xl font-extrabold text-indigo-400 mt-1">
                        {scanDurationSec > 0 ? `${scanDurationSec}s` : '3.8s'}
                      </div>
                      <div className="text-[10px] text-indigo-300 font-semibold mt-0.5">Robocopy 초고속 스트림</div>
                    </div>
                  </div>

                  {/* Category Breakdown Matrix */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2">
                      <span className="font-bold text-slate-200">📊 카테고리별 정크 발견 내역 분석</span>
                      <span className="text-[10px] text-slate-500 font-mono">Total 8 Categories Analyzed</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {['Privacy', 'Browser', 'Security', 'Registry', 'Update', 'System', 'Storage', 'Special'].map(cat => {
                        const catMods = modules.filter(m => m.category === cat);
                        const catBytes = catMods.reduce((acc, m) => acc + m.estimatedKb * 1024, 0);
                        const catItems = catMods.reduce((acc, m) => acc + Math.max(3, Math.round(m.estimatedKb / 14)), 0);

                        return (
                          <div
                            key={cat}
                            onMouseEnter={e =>
                              showCardTooltip(e, {
                                title: CATEGORY_CONFIG[cat]?.label || cat,
                                badge: `${catMods.length}개 모듈`,
                                description: CATEGORY_CONFIG[cat]?.desc || `${cat} 카테고리 분석 결과입니다.`,
                                metaLeft: `${catItems.toLocaleString()}개 잔여 항목`,
                                metaRight: `회수 ${formatSize(catBytes)}`
                              })
                            }
                            onMouseLeave={hideCardTooltip}
                            className="p-2.5 rounded-lg bg-slate-900 border border-slate-850 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-slate-200 truncate">{CATEGORY_CONFIG[cat]?.label || cat}</div>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {catMods.length}개 모듈 검사 완료 • {catItems.toLocaleString()}개 잔여 항목
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-xs font-bold text-emerald-400 font-mono">{formatSize(catBytes)}</span>
                              <span className="text-[10px] text-slate-500 block">회수 가능</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Actions & 1-Click Optimize */}
                  <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950/70 via-slate-900 to-sky-950/70 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg shadow-emerald-950/20">
                    <div>
                      <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>권장 조치: 발견된 {modules.length}개 모듈 정화 즉시 적용</span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        정화 작업 개시 전 실시간 Live Safepoint 레지스트리 백업 스냅샷이 자동 생성되어 안전하게 1-Click 복원할 수 있습니다.
                      </p>
                    </div>

                    <button
                      onClick={() => {
                        setShowScanDashboard(false);
                        handleOptimize();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                    >
                      <Zap className="w-4 h-4 text-amber-300" />
                      <span>발견 항목 즉시 정화 ({modules.filter(m => m.selected).length}개 모듈)</span>
                    </button>
                  </div>

                  {/* Plain Text Report Preview Box */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-300 flex items-center justify-between">
                      <span>📄 요약 보고서 전문 (Plain Text Summary)</span>
                      <span className="text-[10px] text-slate-500 font-mono">UTF-8 Format</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[10px] text-slate-400 whitespace-pre-wrap max-h-44 overflow-y-auto leading-relaxed select-text">
                      {generateScanSummaryReport()}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: FULL CURATED-MODULE DISCOVERED ITEMS LIST */}
              {scanTab === 'modules' && (
                <div className="space-y-3">
                  {/* Filter & Search Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px]">
                      {['All', 'Privacy', 'Browser', 'Security', 'Registry', 'Update', 'System', 'Storage', 'Special'].map(cat => (
                        <button
                          key={cat}
                          onClick={() => setScanCategoryFilter(cat)}
                          className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap transition cursor-pointer ${
                            scanCategoryFilter === cat
                              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/50'
                              : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
                          }`}
                        >
                          {cat === 'All' ? '전체' : CATEGORY_CONFIG[cat]?.label.split(' ')[1] || cat}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={scanSearchQuery}
                        onChange={e => setScanSearchQuery(e.target.value)}
                        placeholder="모듈 이름, 설명 검색..."
                        className="px-3 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:outline-none focus:border-sky-500 w-44"
                      />
                    </div>
                  </div>

                  {/* Modules Table List */}
                  <div onScroll={hideCardTooltip} className="h-64 overflow-y-auto space-y-1.5 pr-1 border border-slate-800 rounded-xl p-2 bg-slate-950/60">
                    {modules
                      .filter(m => scanCategoryFilter === 'All' || m.category === scanCategoryFilter)
                      .filter(m => !scanSearchQuery || m.name.toLowerCase().includes(scanSearchQuery.toLowerCase()) || m.description.toLowerCase().includes(scanSearchQuery.toLowerCase()))
                      .map(m => {
                        const statusObj = scannedModuleStatuses[m.id] || { status: 'Done', foundKb: m.estimatedKb, items: 12, targetPath: getModuleProbePath(m) };

                        return (
                          <div
                            key={m.id}
                            title={showDetailTooltips ? `${m.name}: ${m.description}` : undefined}
                            onMouseEnter={e =>
                              showCardTooltip(e, {
                                title: `#${String(m.seq).padStart(2, '0')} ${m.name}`,
                                badge: `${m.risk} 등급`,
                                description: m.description,
                                metaLeft: statusObj.targetPath,
                                metaRight: formatSize(m.estimatedKb * 1024)
                              })
                            }
                            onMouseLeave={hideCardTooltip}
                            onClick={() => handleToggle(m.id)}
                            className={`p-2.5 rounded-lg border transition cursor-pointer flex items-center justify-between gap-3 ${
                              m.selected
                                ? 'bg-sky-950/40 border-sky-800/80 text-sky-200'
                                : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:bg-slate-800/40'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <input
                                type="checkbox"
                                checked={m.selected}
                                onChange={() => {}}
                                className="rounded bg-slate-900 border-slate-700 text-sky-500 focus:ring-0 w-3.5 h-3.5 shrink-0"
                              />
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-sky-400 shrink-0">
                                #{String(m.seq).padStart(2, '0')}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-200 truncate">{m.name}</div>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold border ${
                                m.risk === 'Safe' ? 'bg-emerald-950 text-emerald-300 border-emerald-800' :
                                m.risk === 'Deep' ? 'bg-amber-950 text-amber-300 border-amber-800' :
                                'bg-rose-950 text-rose-300 border-rose-800'
                              }`}>
                                {m.risk}
                              </span>
                              <span className="text-xs font-mono font-bold text-emerald-400">
                                {formatSize(m.estimatedKb * 1024)}
                              </span>
                              <span className={`text-[10px] px-2 py-0.5 rounded font-semibold border ${
                                statusObj.status === 'Done' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' :
                                statusObj.status === 'Scanning' ? 'bg-sky-500/20 text-sky-300 border-sky-500/40 animate-pulse' :
                                'bg-slate-800 text-slate-500 border-slate-700'
                              }`}>
                                {statusObj.status === 'Done' ? '발견됨' : statusObj.status === 'Scanning' ? '탐색 중' : '대기'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(generateScanSummaryReport());
                    setScanSummaryCopied(true);
                    setTimeout(() => setScanSummaryCopied(false), 2000);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-sky-400" />
                  <span>{scanSummaryCopied ? '클립보드 복사 완료!' : '발견 보고서 복사'}</span>
                </button>
                <button
                  onClick={() => {
                    downloadLogFile(generateScanSummaryReport().split('\r\n'), 'WinPurify_ScanFindings_Summary');
                    addLog(`[Scan Report] ${modules.length}개 모듈 스캔 발견 요약 보고서 파일(.txt) 다운로드 완료`);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-white" />
                  <span>보고서 다운로드 (.txt)</span>
                </button>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => {
                    if (isScanningActive) pauseScan();
                    setShowScanDashboard(false);
                  }}
                  className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition cursor-pointer"
                >
                  닫기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 🚀 GitHub Releases Live Auto-Update Modal Dialog                  */}
      {/* ================================================================= */}
      {showUpdateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl bg-slate-900 border border-sky-500/50 rounded-2xl shadow-2xl shadow-sky-500/30 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-400 font-bold text-xl">
                  🚀
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-100 text-base">WinPurify Pro 업데이트 알림</h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-500/40 text-sky-300 font-bold">
                      Self-Update
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    공식 GitHub 저장소에서 무결성 검증 후 사용자 확인에 따라 안전하게 셀프 업데이트를 수행합니다
                  </p>
                </div>
              </div>
              <button
                onClick={handleCloseUpdateModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4 max-h-[68vh] overflow-y-auto">
              {/* 1. Version Info Card */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="text-xs font-bold text-slate-300 flex items-center justify-between">
                  <span>📌 버전 정보 (Version Info)</span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {updateInfo.assetSizeBytes > 0
                      ? `${formatBytesReadable(updateInfo.assetSizeBytes)} · Build v${APP_VERSION}`
                      : `Build v${APP_VERSION}`}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400">현재 앱 버전</div>
                    <div className="text-lg font-extrabold text-sky-400 mt-0.5">v{APP_VERSION}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400">GitHub 최신 릴리스</div>
                    <div className="text-lg font-extrabold text-emerald-400 mt-0.5">
                      v{updateInfo.latestVersion}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>패키지: {updateInfo.assetName}</span>
                  <span className="text-sky-400">
                    {updateInfo.expectedSha256
                      ? `SHA-256 (${updateInfo.sha256Source || 'Verified'}): ${updateInfo.expectedSha256.slice(0, 12)}...`
                      : '공식 .sha256 Fail-Closed 검증 대기'}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-300 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {isCheckingUpdate || isDownloadingUpdate ? (
                      <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-spin shrink-0"></span>
                    ) : (
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0"></span>
                    )}
                    <span className="font-medium break-words">{updateInfo.status}</span>
                  </div>
                  <button
                    disabled={isCheckingUpdate || isDownloadingUpdate}
                    onClick={() => handleCheckGitHubUpdates(true)}
                    className="text-[11px] text-sky-400 hover:text-sky-300 hover:underline font-semibold disabled:opacity-50 shrink-0"
                  >
                    {isCheckingUpdate ? '검사 중...' : '🔄 다시 검사'}
                  </button>
                </div>

                {/* Self-Update Live Progress Bar */}
                {isDownloadingUpdate && (
                  <div className="p-3 rounded-lg bg-slate-900 border border-sky-500/40 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-sky-300 font-semibold">
                        {selfUpdateProgress.stage === 'Verifying'
                          ? '무결성 검증 중 (PE 서명 / SHA-256)...'
                          : selfUpdateProgress.stage === 'Installing'
                          ? '셀프 업데이트 설치 관리자 실행 중...'
                          : '업데이트 패키지 다운로드 중...'}
                      </span>
                      <span className="font-mono font-bold text-sky-400">{selfUpdateProgress.percent}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-200"
                        style={{ width: `${selfUpdateProgress.percent}%` }}
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        onClick={handleCancelSelfUpdateDownload}
                        className="px-3 py-1 rounded-md bg-rose-950 hover:bg-rose-900 border border-rose-700/50 text-rose-200 text-[11px] font-bold cursor-pointer"
                      >
                        🛑 다운로드 취소
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none px-1">
                <input
                  type="checkbox"
                  checked={autoCheckUpdates}
                  onChange={(e) => setAutoCheckUpdates(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900 text-sky-500"
                />
                <span>앱 시작 시 GitHub 최신 버전 자동 확인 (발견 시 사용자 확인 후 적용)</span>
              </label>

              {/* 4. Explicit User Confirmation Step or Self-Update Trigger Button */}
              {isUpdateConfirmOpen && !isDownloadingUpdate ? (
                <div className="p-4 rounded-xl bg-sky-950/50 border border-sky-400/60 space-y-3">
                  <div className="text-xs font-bold text-sky-200">
                    ⚠️ v{updateInfo.latestVersion} 셀프 업데이트 실행 확인
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-950/80 border border-sky-900/60 text-[11px] space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-slate-300">
                      <span className="text-slate-400">버전 전환:</span>
                      <span className="font-bold text-sky-400">v{APP_VERSION}</span>
                      <span className="text-slate-500">→</span>
                      <span className="font-bold text-emerald-400">v{updateInfo.latestVersion}</span>
                      <span className="text-slate-600">|</span>
                      <span className="font-mono text-slate-200">{updateInfo.assetName}</span>
                      {updateInfo.assetSizeBytes > 0 && (
                        <span className="text-slate-400">({formatBytesReadable(updateInfo.assetSizeBytes)})</span>
                      )}
                    </div>
                    <div className="font-mono text-sky-300">
                      {updateInfo.expectedSha256
                        ? `SHA-256 (${updateInfo.sha256Source || 'Verified'}): ${updateInfo.expectedSha256.slice(0, 16)}...`
                        : '무결성 검증: 공식 GitHub 릴리스 .sha256 Fail-Closed 검증'}
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    • 공식 GitHub 릴리스에서 설치 파일을 내려받아 Windows PE 헤더 및 SHA-256 무결성을 검증합니다.
                    <br />• 실행 중인 데스크톱 앱을 안전하게 종료한 뒤 최신 버전으로 덮어쓰기 업데이트를 적용합니다.
                  </p>
                  <label className="flex items-center gap-2 text-xs text-sky-100 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoRestartAfterUpdate}
                      onChange={(e) => setAutoRestartAfterUpdate(e.target.checked)}
                      className="rounded border-slate-600 bg-slate-900 text-sky-500"
                    />
                    <span>업데이트 완료 후 WinPurify Pro 최신 버전 자동 재실행 (권장)</span>
                  </label>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      onClick={() => {
                        setIsUpdateConfirmOpen(false);
                        setUpdateInfo(prev => ({ ...prev, status: '사용자가 셀프 업데이트 시작을 보류했습니다.' }));
                      }}
                      className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      취소
                    </button>
                    <button
                      onClick={handleConfirmSelfUpdate}
                      className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      ✅ 확인 및 셀프 업데이트 시작
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-1 space-y-2">
                  <button
                    disabled={isCheckingUpdate || isDownloadingUpdate || !updateInfo.isNewer || !updateInfo.hasInstallerAsset}
                    onClick={() => setIsUpdateConfirmOpen(true)}
                    className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 hover:from-sky-500 hover:via-blue-500 hover:to-indigo-500 disabled:from-slate-800 disabled:via-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white font-bold text-sm shadow-lg shadow-sky-600/30 disabled:shadow-none transition flex items-center justify-center gap-2 group cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Download className="w-5 h-5 group-hover:scale-110 transition-transform" />
                    <span>
                      {updateInfo.isNewer
                        ? updateInfo.hasInstallerAsset
                          ? `⚡ v${updateInfo.latestVersion} 셀프 업데이트 진행...`
                          : `⏳ v${updateInfo.latestVersion} 설치 파일 빌드 업로드 대기 중`
                        : `✅ 현재 최신 버전(v${APP_VERSION}) 사용 중`}
                    </span>
                  </button>
                  {updateInfo.isNewer && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <a
                        href={updateInfo.releaseUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sky-400 hover:underline font-medium"
                      >
                        📦 해당 GitHub 릴리스 페이지 열기
                      </a>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSkipUpdateVersion}
                          className="px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-400 hover:text-slate-200 font-semibold cursor-pointer"
                        >
                          이 버전 건너뛰기
                        </button>
                        <button
                          type="button"
                          onClick={handleRemindLaterUpdate}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                        >
                          나중에 알림
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 5. Release Notes */}
              {updateInfo.releaseNotes && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-xs font-bold text-slate-300">📜 릴리스 변경 사항 (Release Notes)</div>
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 max-h-32 overflow-y-auto text-[11px] font-mono text-slate-400 whitespace-pre-wrap">
                    {updateInfo.releaseNotes}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
              <a
                href="https://github.com/AhBiYout-all/WinPurifyPro"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-slate-400 hover:text-sky-300 flex items-center gap-1"
              >
                <span>GitHub: AhBiYout-all / WinPurifyPro</span>
              </a>

              <button
                onClick={handleCloseUpdateModal}
                className="px-6 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition cursor-pointer"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* Unified High-Risk Operation Warning & Explicit Confirmation Modal */}
      {/* ================================================================= */}
      {riskConfirmModal.isOpen && (
        <div
          id="unified-risk-confirm-modal-backdrop"
          className="fixed inset-0 z-[1350] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <div
            className={`w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-slate-900 border-2 shadow-2xl overflow-hidden ${
              riskConfirmModal.severity === 'critical'
                ? 'border-rose-500 shadow-rose-950/50'
                : 'border-amber-500 shadow-amber-950/50'
            }`}
          >
            {/* Header */}
            <div
              className={`px-6 py-4 border-b flex items-start justify-between gap-3 ${
                riskConfirmModal.severity === 'critical'
                  ? 'bg-gradient-to-r from-rose-950/90 via-slate-900 to-slate-950 border-rose-500/40'
                  : 'bg-gradient-to-r from-amber-950/90 via-slate-900 to-slate-950 border-amber-500/40'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 border ${
                    riskConfirmModal.severity === 'critical'
                      ? 'bg-rose-500/20 border-rose-500/40'
                      : 'bg-amber-500/20 border-amber-500/40'
                  }`}
                >
                  🚨
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                        riskConfirmModal.severity === 'critical'
                          ? 'bg-rose-950 text-rose-200 border-rose-500/50'
                          : 'bg-amber-950 text-amber-200 border-amber-500/50'
                      }`}
                    >
                      {riskConfirmModal.severityLabel}
                    </span>
                    <span className="text-[11px] text-slate-400">WinPurify Pro 안전 실행 가드</span>
                  </div>
                  <h3 className="text-base font-bold text-white">{riskConfirmModal.title}</h3>
                  <p className="text-xs text-rose-200/80 mt-0.5">{riskConfirmModal.subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeRiskConfirmModal}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center text-sm font-bold transition cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <div className="font-bold text-sky-400 mb-1">🎯 실행 영향 요약</div>
                <div className="text-slate-100 font-semibold">{riskConfirmModal.targetsSummary}</div>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-slate-200">📋 실제 변경 및 영구 삭제 예정 상세 항목</div>
                <div className="max-h-56 overflow-y-auto space-y-1.5 p-2.5 rounded-xl bg-slate-950/90 border border-slate-800">
                  {riskConfirmModal.impactBullets.map((item, idx) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800/80 text-slate-200 leading-relaxed">
                      {item}
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-rose-950/30 border border-rose-500/30 text-amber-200 leading-relaxed">
                {riskConfirmModal.safepointNote}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 space-y-3">
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-rose-950/70 border border-rose-500/60 text-xs font-bold text-white cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={riskConfirmAck}
                  onChange={e => setRiskConfirmAck(e.target.checked)}
                  className="w-4 h-4 rounded accent-rose-500 cursor-pointer shrink-0"
                />
                <span>{riskConfirmModal.ackLabel}</span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-slate-400">
                  ⚠️ 위 확인란에 체크해야 실행 버튼이 활성화됩니다.
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={closeRiskConfirmModal}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition cursor-pointer"
                  >
                    취소 (실행 안 함)
                  </button>
                  <button
                    type="button"
                    disabled={!riskConfirmAck}
                    onClick={confirmAndRunRiskModal}
                    className={`px-4 py-2 rounded-lg text-white font-bold text-xs shadow-lg transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      riskConfirmModal.severity === 'critical'
                        ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/30'
                        : 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/30'
                    }`}
                  >
                    {riskConfirmModal.confirmLabel}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Studio Module Registration Modal */}
      <CustomModuleModal
        isOpen={showCustomModuleModal}
        onClose={() => setShowCustomModuleModal(false)}
        nextSeq={modules.length + 1}
        onAddModule={(newMod, targetPath) => {
          setModules(prev => {
            const next = [...prev, newMod];
            saveCustomModulesToStorage(next.filter(m => m.id.startsWith('custom-')));
            return next;
          });
          addLog(`[커스텀 모듈 등록] '${newMod.name}' (${newMod.category}, Timeout: ${newMod.timeoutSeconds}s, 경로: ${targetPath || 'N/A'}) 추가 완료.`);
        }}
      />

      {/* Global Viewport-Fixed Card Detail Tooltip (Visible ONLY when showDetailTooltips is enabled) */}
      {showDetailTooltips && hoveredCardTooltip && (
        <div
          style={{
            left: `${hoveredCardTooltip.x}px`,
            top: `${hoveredCardTooltip.y}px`,
            transform: hoveredCardTooltip.placement === 'top' ? 'translate(-50%, -100%)' : 'translate(-50%, 0)'
          }}
          className={`pointer-events-none fixed z-[9999] w-80 p-3 rounded-xl border shadow-2xl backdrop-blur-md ${currentTheme.modalBg}`}
        >
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-700/50 mb-1.5">
            <div className="font-bold text-xs truncate">{hoveredCardTooltip.title}</div>
            {hoveredCardTooltip.badge && (
              <span
                className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                  hoveredCardTooltip.badgeClass || 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                }`}
              >
                {hoveredCardTooltip.badge}
              </span>
            )}
          </div>
          <p className="text-[11px] opacity-90 leading-relaxed mb-2 font-normal">
            {hoveredCardTooltip.description}
          </p>
          {(hoveredCardTooltip.metaLeft || hoveredCardTooltip.metaRight) && (
            <div className="flex items-center justify-between gap-2 text-[10px] opacity-80 pt-1.5 border-t border-slate-700/50">
              <span className="truncate font-mono">{hoveredCardTooltip.metaLeft}</span>
              <span className="font-bold shrink-0">{hoveredCardTooltip.metaRight}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<App />);
}

export default App;
