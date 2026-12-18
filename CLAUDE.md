@AGENTS.md

Коротко про те, чого немає в AGENTS.md:

- Готово, коли `bash scripts/check.sh` проходить і ви пройшли `.claude/skills/verify/SKILL.md`; вивід обох
  додайте до звіту. Що не вдалося запустити, позначайте як неперевірене.
- Пуш у `main` одразу йде в Lovable (консоль), а пуш, що зачіпає `platform/`, ще й розгортає platform-api на
  Railway через `.github/workflows/deploy-platform.yml`. Тому в `main` іде лише те, що пройшло перевірку.
- Платформа `platform/` — це API аналітики Palanter, перенесений сюди; консоль викликає його за
  `VITE_API_BASE_URL`, тож зміна відповіді API ламає екрани, якщо їх не оновити разом.
