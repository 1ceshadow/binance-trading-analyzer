@echo off
REM 同步 Windows 系统时间
REM 运行此脚本以修复时间问题

echo 正在同步系统时间...

REM 方法 1: 使用 w32tm 同步（需要管理员权限）
w32tm /resync /force

echo.
echo 时间同步完成！
pause
