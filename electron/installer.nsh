; Photorium Windows NSIS Installer Customization (v1.86.8)
; Fixes SE_ERR_NOASSOC when launching "Photorium Studio.lnk" on the Finish page
; by pointing $launchLink directly to the installed Photorium executable.

!macro customInstall
  !ifndef BUILD_UNINSTALLER
    StrCpy $launchLink "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  !endif
!macroend
