@echo off
cd /d "%~dp0"
for /f %%b in ('git branch --show-current') do set RAMA=%%b
findstr /C:"USER_ACCESSING" appsscript.json >nul && (echo appsscript.json tenia el manifiesto del hub, lo restauro. & git checkout -- appsscript.json)
echo Rama: %RAMA%
echo.
git status --short
echo.
if not "%RAMA%"=="main" goto msg
set /p C=Estas en main. Guardar igual? s/n: 
if /i not "%C%"=="s" goto fin
:msg
set /p MSG=Mensaje del commit: 
if "%MSG%"=="" (echo Sin mensaje. Cancelado. & goto fin)
git add -A || goto fin
git commit -m "%MSG%" || goto fin
set /p P=Subir tambien a GitHub? s/n: 
if /i "%P%"=="s" git push -u origin %RAMA%
:fin
pause