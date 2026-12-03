#pragma code_page 65001
#define AppName "VKxd Launcher — Python nativo"
#define AppExeName "vkxd-launcher-python.exe"

[Setup]
AppId={{8C7B5DC0-8F37-4BE8-AD5C-2A2B5388808F}
AppName={#AppName}
AppVersion=Beta 1
AppPublisher=VKxd Launcher
DefaultDirName={localappdata}\Programs\VKxd Launcher\Python nativo
DefaultGroupName=VKxd Launcher
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
MinVersion=10.0
OutputDir=.
OutputBaseFilename=VKxd-Launcher-Native-Python-beta.1-x64-Setup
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
Source: "..\..\dist\vkxd-launcher-python.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\VKxd Launcher — Python nativo"; Filename: "{app}\{#AppExeName}"
Name: "{autodesktop}\VKxd Launcher — Python nativo"; Filename: "{app}\{#AppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExeName}"; Description: "Iniciar o VKxd Launcher"; Flags: nowait postinstall skipifsilent
