; Photorium Windows NSIS custom hooks
; Fixes "This file does not have an app associated with it for performing this action"
; when launching the app after setup completes (especially all-users / ProgramData
; installs where ShellExecute on Start Menu .lnk shortcuts fails on Windows).

!macro customInstall
  !ifndef BUILD_UNINSTALLER
    ; Point $launchLink directly at Photorium.exe instead of the Start Menu .lnk
    ; shortcut so post-install and auto-update launches never depend on .lnk handlers.
    StrCpy $launchLink "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  !endif
!macroend

!macro customFinishPage
  !ifndef BUILD_UNINSTALLER
    Function StartApp
      ${if} ${isUpdated}
        StrCpy $1 "--updated"
      ${else}
        StrCpy $1 ""
      ${endif}
      ${StdUtils.ExecShellAsUser} $0 "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "" "$1"
      ${if} $0 != "ok"
        Exec '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" $1'
      ${endif}
    FunctionEnd

    !ifndef HIDE_RUN_AFTER_FINISH
      !define MUI_FINISHPAGE_RUN
      !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
    !endif
    !insertmacro MUI_PAGE_FINISH
  !endif
!macroend
