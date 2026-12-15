# The Learning Collective website

Home tutoring for children aged 4 to 12. This is a plain website (HTML, CSS and JavaScript), so there is nothing to install or build.

## What's in this folder

| File | What it is |
| --- | --- |
| `index.html` | The whole website: Home, Services, Book a session, Contact us, Refer a parent, Books |
| `config.js` | The one setting you fill in: your Google Apps Script link |
| `logo.png`, `cover.jpg`, `page-*.jpg` | The logo, the book cover and the sample pages |
| `google-apps-script/Code.gs` | The script that saves the forms into your Google Sheet |
| `netlify.toml` | Settings for Netlify |

## Step 1: Connect the forms to Google Sheets (about 10 minutes)

1. Go to [sheets.new](https://sheets.new) to make a new Google Sheet. Name it something like "Learning Collective forms".
2. In the Sheet, open **Extensions > Apps Script**.
3. Delete the code that is there. Copy everything from `google-apps-script/Code.gs` and paste it in.
4. Optional: to get an email for every new form, put your email address between the quotes on the `NOTIFY_EMAIL` line.
5. Click the **Save** icon.
6. In the menu next to **Run** at the top, choose `setup`, then click **Run**. Google asks for permission. Choose your account, then **Advanced > Go to project (unsafe) > Allow**. Your Sheet now has **Bookings** and **Messages** tabs.
7. Click **Deploy > New deployment**. Click the gear icon next to "Select type" and choose **Web app**.
   - Description: `Website forms`
   - Execute as: **Me**
   - Who has access: **Anyone**
8. Click **Deploy**. If Google asks you to allow access again: choose your account, then **Advanced > Go to project (unsafe) > Allow**. This screen appears because the script is your own and Google hasn't reviewed it.
9. Copy the **Web app URL**. It ends in `/exec`.
10. Open `config.js` and paste the link between the quotes:

   ```js
   window.LC_CONFIG = {
     sheetUrl: "https://script.google.com/macros/s/XXXXXXXX/exec"
   };
   ```

The first booking request creates a **Bookings** tab in your Sheet, and the first message creates a **Messages** tab. Each has its own column headings.

**If you change `Code.gs` later:** go to **Deploy > Manage deployments**, click the pencil icon, choose **Version: New version**, then click **Deploy**. Doing it this way keeps the same link.

## Step 2: Put the files on GitHub

1. Sign in at [github.com](https://github.com) and click **New repository**. Name it `thelearningcollectivellc`, then click **Create repository**.
2. On the new repository page, click **uploading an existing file**.
3. Drag in **everything in this folder**, including the `google-apps-script` folder. Don't drag in the folder itself.
4. Click **Commit changes**.

## Quick option: put the site live in one minute (no GitHub needed)

1. Open [the project's Deploys page](https://app.netlify.com/projects/the-learning-collective-txrt/deploys).
2. Drag this whole folder onto the box that says "Drag and drop your project output folder here".

Do this again whenever you change a file. Step 3 below saves you from that by making Netlify update the site on its own.

## Step 3: Connect GitHub to Netlify

The Netlify project **the-learning-collective-txrt** is already created.

1. Open [the project in Netlify](https://app.netlify.com/projects/the-learning-collective-txrt).
2. Go to **Project configuration > Build & deploy > Continuous deployment > Link repository**. Choose **GitHub**, then choose your `thelearningcollectivellc` repository and the `main` branch.
3. Leave the build command empty and set the publish directory to `.` (a full stop). Then click **Deploy**.

From then on, Netlify updates the live site within a minute of every change you save on GitHub, for example after you edit `config.js`.

Your site address is **https://the-learning-collective-txrt.netlify.app**. To use your own domain, open **Domain management** in Netlify.

## Changing things later

- **Amazon link:** in `index.html`, search for `const AMAZON` and change the link.
- **Tutor details, subjects and ages:** these are plain text in `index.html`. Search for the words you want to change.
- **Referral links** use the site's own address automatically, so they keep working if you add your own domain.

## Testing the forms

After Step 1, open the live site, send a test booking and a test message, and then check that both appear in your Sheet. If nothing arrives:
- Check that `config.js` has the full `/exec` link.
- Check that the deployment's "Who has access" is set to **Anyone**.
