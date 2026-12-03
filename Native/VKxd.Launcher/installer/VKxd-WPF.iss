#pragma code_page 65001
#define AppName "VKxd Launcher — Windows nativo (WPF)"
#define AppExeName "VKxd.Launcher.exe"

[Setup]
AppId={{E568DBD6-7DC2-48F2-8BB6-9F528061502E}
AppName={#AppName}
AppVersion=Beta 1
AppPublisher=VKxd Launcher
DefaultDirName={localappdata}\Programs\VKxd Launcher\Windows nativo (WPF)
DefaultGroupName=VKxd Launcher
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
MinVersion=10.0
OutputDir=.
OutputBaseFilename=VKxd-Launcher-Native-Windows-WPF-beta.1-x64-Setup
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\{#AppExeName}
SetupLogging=yes

[Languages]
Name: "brazilianportuguese"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "desktopicon"; Description: "Criar atalho na área de trabalho"; GroupDescription: "Atalhos adicionais:"; Flags: unchecked

[Files]
Source: "..\bin\Release\net10.0-windows\win-x64\publish\VKxd.Launcher.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\VKxd Launcher — Windows nativo (WPF)"; Filename: "{app}\{#AppExeName}"
Name: "{autodesktop}\VKxd Launcher — Windows nativo (WPF)"; Filename: "{app}\{#AppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExeName}"; Description: "Iniciar o VKxd Launcher"; Flags: nowait postinstall skipifsilent
