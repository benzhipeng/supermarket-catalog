#!/bin/bash
cd /Users/ben/Workspace/supermarket-catalog || exit 1
python3 scripts/update_aldi.py >> /tmp/catalog-github-aldi.log 2>&1 || exit 1
git add aldi/data.js aldi/data.json data/aldi_catalog.json
git diff --cached --quiet && exit 0
git -c user.name="catalog-bot" -c user.email="catalog-bot@users.noreply.github.com" commit -m "chore: update ALDI catalog $(date +%F)" >> /tmp/catalog-github-aldi.log 2>&1
git pull --rebase origin main >> /tmp/catalog-github-aldi.log 2>&1
git push origin main >> /tmp/catalog-github-aldi.log 2>&1
