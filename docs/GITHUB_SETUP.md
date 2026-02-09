# Link this project to your GitHub account

Your repo is initialized with an initial commit on branch `main`. Follow these steps to push it to GitHub.

## 1. Create a new repository on GitHub

1. Go to [github.com/new](https://github.com/new).
2. Set **Repository name** (e.g. `ClauseIQ` or `ClauseGuard`).
3. Choose **Private** or **Public**.
4. **Do not** add a README, .gitignore, or license (they already exist locally).
5. Click **Create repository**.

## 2. Add the remote and push

Copy your new repo’s URL (e.g. `https://github.com/YOUR_USERNAME/ClauseIQ.git` or `git@github.com:YOUR_USERNAME/ClauseIQ.git`), then run:

```bash
cd /Users/ekambindra/ClauseIQ

# Add your GitHub repo as origin (replace with your URL)
git remote add origin https://github.com/YOUR_USERNAME/ClauseIQ.git

# Push the main branch
git push -u origin main
```

If you use SSH:

```bash
git remote add origin git@github.com:YOUR_USERNAME/ClauseIQ.git
git push -u origin main
```

## 3. Confirm

Refresh the repo page on GitHub; you should see all project files and the initial commit.

---

After this is done, we can continue with the remaining app items (Stripe Checkout link, rate limiting, PDF export, observability, etc.).
