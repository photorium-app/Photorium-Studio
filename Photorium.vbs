' Photorium Silent Desktop Launcher
Option Explicit
Dim fso, sh, appDir, nodeCheck, nmDir, envFile, port, i, ready, edge1, edge2, chrome1, chrome2, url

Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
appDir = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = appDir

' 1. Check Node.js
On Error Resume Next
nodeCheck = sh.Run("cmd /c where node >nul 2>nul", 0, True)
If Err.Number <> 0 Or nodeCheck <> 0 Then
  MsgBox "Node.js 18+ was not found on this computer." & vbCrLf & vbCrLf & "Please install Node.js LTS from https://nodejs.org/ and re-launch Photorium.", vbCritical, "Photorium Studio"
  WScript.Quit 1
End If
On Error GoTo 0

' 2. Check dependencies
nmDir = fso.BuildPath(appDir, "node_modules")
If Not fso.FolderExists(nmDir) Then
  sh.Run "cmd /c title Photorium First-Time Setup && echo Installing studio dependencies (first launch only)... && npm install --legacy-peer-deps --no-fund --no-audit", 1, True
End If

' 3. Prepare env
envFile = fso.BuildPath(appDir, ".env")
If Not fso.FileExists(envFile) And fso.FileExists(fso.BuildPath(appDir, ".env.example")) Then
  fso.CopyFile fso.BuildPath(appDir, ".env.example"), envFile, True
End If

' Clean old markers
On Error Resume Next
If fso.FileExists(fso.BuildPath(appDir, ".server-port")) Then fso.DeleteFile fso.BuildPath(appDir, ".server-port"), True
If fso.FileExists(fso.BuildPath(appDir, ".server-status")) Then fso.DeleteFile fso.BuildPath(appDir, ".server-status"), True
If fso.FileExists(fso.BuildPath(appDir, ".server-error")) Then fso.DeleteFile fso.BuildPath(appDir, ".server-error"), True
On Error GoTo 0

' 4. Start server in background
sh.Run "cmd /c npm start", 0, False

' 5. Poll for server readiness using HTTP request
port = "3000"
ready = False

For i = 1 To 45
  WScript.Sleep 1000
  
  ' Check if port file written
  If fso.FileExists(fso.BuildPath(appDir, ".server-port")) Then
    On Error Resume Next
    Dim ts
    Set ts = fso.OpenTextFile(fso.BuildPath(appDir, ".server-port"), 1)
    port = Trim(ts.ReadLine())
    ts.Close
    Set ts = Nothing
    On Error GoTo 0
  End If
  
  ' Probe health check endpoint
  On Error Resume Next
  Dim http
  Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  If http Is Nothing Then Set http = CreateObject("MSXML2.ServerXMLHTTP")
  If http Is Nothing Then Set http = CreateObject("WinHttp.WinHttpRequest.5.1")
  
  If Not http Is Nothing Then
    http.setTimeouts 800, 800, 800, 1000
    http.open "GET", "http://127.0.0.1:" & port & "/api/health", False
    http.send
    If Err.Number = 0 Then
      If http.status = 200 Then
        ready = True
        Set http = Nothing
        Exit For
      End If
    End If
    Set http = Nothing
    Err.Clear
  End If
  On Error GoTo 0
Next

If Not ready Then
  MsgBox "Photorium server timed out during startup." & vbCrLf & vbCrLf & "Please run 'Launch Photorium.bat' to see the console output and diagnose any startup errors.", vbExclamation, "Photorium Studio"
  WScript.Quit 1
End If

url = "http://localhost:" & port

' 6. Open standalone window (Edge/Chrome app mode or default browser)
edge1 = sh.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Microsoft\Edge\Application\msedge.exe"
edge2 = sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\Microsoft\Edge\Application\msedge.exe"
chrome1 = sh.ExpandEnvironmentStrings("%ProgramFiles%") & "\Google\Chrome\Application\chrome.exe"
chrome2 = sh.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Google\Chrome\Application\chrome.exe"

If fso.FileExists(edge1) Then
  sh.Run Chr(34) & edge1 & Chr(34) & " --app=" & url, 1, False
ElseIf fso.FileExists(edge2) Then
  sh.Run Chr(34) & edge2 & Chr(34) & " --app=" & url, 1, False
ElseIf fso.FileExists(chrome1) Then
  sh.Run Chr(34) & chrome1 & Chr(34) & " --app=" & url, 1, False
ElseIf fso.FileExists(chrome2) Then
  sh.Run Chr(34) & chrome2 & Chr(34) & " --app=" & url, 1, False
Else
  sh.Run url, 1, False
End If
