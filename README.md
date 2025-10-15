# 🐙 GitHub Profile Searcher (HTML/CSS/JS)

Search GitHub users, view detailed profile (bio, followers, repos), filter/sort repositories, language summary, bookmarks, and dark/light mode.

## Run
Open `index.html` (yoki VS Code **Live Server**).

## Features
- User search (login/full name), paging (**Load more**)
- Profile details: avatar, bio, company, location, links
- Repos (max 100): filter by language, sort by updated/stars/name
- Bookmark profiles (localStorage)
- GitHub **rate limit** indicator (optional PAT to increase)
- Dark/Light mode

## API (REST v3)
- Search users: `GET /search/users?q=<query>&page=&per_page=`
- User: `GET /users/:username`
- Repos: `GET /users/:username/repos?per_page=100&sort=updated`
- Rate limit: `GET /rate_limit`

> Tip: **Personal Access Token (optional)** → yuqori rate-limit uchun.

## Author
**Bobokulov Shakhzod**