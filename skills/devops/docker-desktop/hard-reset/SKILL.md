---
name: hard-reset
description: Restart Docker Desktop on Windows when its shutdown or daemon is stuck. Triggers: Docker Desktop hangs, Docker will not stop, hard restart Docker.
---

# Docker Desktop hard reset

Use this skill for a Windows Docker Desktop daemon that is stuck starting, stopping, or responding to Docker CLI commands.

A hard reset stops every running container in this Docker Desktop instance. It does not delete images, volumes, or Docker data. Tell the user about the container interruption unless they already authorized the reset in the current task. Never run `docker system prune`, remove volumes, or delete Docker data as part of a reset.

For a read-only diagnosis, run `scripts/Get-DockerDesktopStatus.ps1` from this skill directory. It reports the service, Desktop processes, daemon response, and container states.

When the user authorizes a hard reset, run `scripts/Reset-DockerDesktop.ps1`. The script force-stops Docker Desktop and its stuck CLI/build processes, relaunches Desktop, waits up to the configured timeout for the daemon, and reports containers that restarted. If process termination or relaunch fails because the shell lacks rights, request an elevated run for that command.

After the reset, check the specific container or application that prompted the request. Containers without a restart policy may remain stopped and need to be started explicitly. Keep their volumes intact.
