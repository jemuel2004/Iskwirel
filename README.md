# Iskwirrel

An offline web app for organizing student schedules and creating reviewers and quizzes. Upload a picture of your schedule and it becomes a calendar. Upload a PDF or PowerPoint and it becomes a reviewer with a quiz. You check the result before it is saved. A squirrel named Iskwirrel welcomes you and stays with you on every screen.

It is free, it works without internet, and you do not need an account. The files you upload are read on your own device and are never sent anywhere. If you want the same classes, reviewers and scores on all your devices, you can make a free account, once accounts are [turned on](#turn-on-accounts).

## Open it

| You want to | Do this |
|---|---|
| Use it right away | Double-click `index.html`. It works without internet. |
| Install it on a Windows computer | Double-click `start.bat`. In the page that opens, go to **Settings** and choose **Install Iskwirrel**. From then on, open it like any other app, with or without internet. This needs [Node.js](https://nodejs.org), which is free. |
| Use it on a phone | Put this folder on a website that uses https, such as Netlify or GitHub Pages. Open the address in Chrome, then install it from the browser menu. On an iPhone, open it in Safari, tap Share, then Add to Home Screen. |

On a Mac or Linux computer, run `node server.js --open` instead of `start.bat`.

**Pick one way and keep using it.** Each way keeps its own data, so classes you add through `index.html` will not show up in the installed app. To move them, go to **Settings**, choose **Back up**, then choose **Restore a backup** in the other one.

The browser inside Messenger or Facebook is one of those separate places, and it cannot install apps. If someone sends you the link there, open it in Chrome or Safari first.

**To update a website**, put the new folder in the same place. People see the new version the second time they open it, and what they added stays.

## The first time

A short introduction in five steps shows what Iskwirrel is, what it can do and how it works. Go on with **Next**, a swipe, the arrow keys or the dots, or choose **Skip**. At the last step you sign up, log in, or use the app without an account.

The introduction comes only once. To see it again, go to **Settings** and choose **Show the introduction**. If you used Iskwirrel before it had an introduction, you will not be stopped by it.

## Turn on accounts

Accounts are off until you connect them to a Firebase project of your own. Firebase is a service of Google that keeps the passwords and the saved work. Its free plan needs no credit card. You do this once, and it takes about ten minutes.

1. Open the [Firebase console](https://console.firebase.google.com), log in with your Google account and create a project. You do not need Google Analytics.
2. In the menu, open **Databases & Storage**, then **Realtime Database**, and choose **Create database**. Pick the place nearest to your users (for the Philippines, Singapore), then **Start in locked mode**.
3. Open the **Rules** tab. Replace everything in it with the content of `js/account/rules.json`, then choose **Publish**. These rules let people reach only their own data, so do not skip this step.
4. In the menu, open **Security**, then **Authentication**. Under **Sign-in method**, choose **Email/Password**, turn it on and save.
5. Go to the project overview and add an app: choose the **Web** icon, type a name, then **Register app**. Firebase now shows a `firebaseConfig` with several values.
6. Copy `apiKey` and `databaseURL` into `js/account/keys.js`, between the quotes.
7. Open the app and try **Sign up**. If it works, put the folder on your website again.

If the `databaseURL` is missing in step 5, copy the address that starts with `https://` from the top of the Realtime Database page. Google may move or rename a menu, so look for the same words if something is in another place.

GitHub or Google may warn you that a key is public. For this kind of key that is normal, because every visitor's browser needs it. The passwords and the rules from step 3 protect the accounts.

What to know about accounts:

- **Saved online:** the email, the name, classes, to-dos, reviewers, quizzes, scores and the study settings. A reviewer contains text from your lesson, so that text is saved online too. **Never sent:** the uploaded files themselves. The theme stays on each device.
- Everything still works without internet. Changes are sent when the connection is back.
- When you log in on a device that already has work on it, Iskwirrel asks if that work belongs to your account.
- As the owner of the Firebase project, you can see in its console who has an account and what it has saved. Passwords cannot be read there. Tell your users about this if you share the app.
- People can change their password, log out, or delete their account with everything it saved, all under **Settings**.
- The free plan stores up to 1 GB, sends up to 10 GB a month and allows 100 open connections at a time. That is enough for a class or a school project.

## Upload instead of typing

**Your schedule.** Go to **Schedule** and choose **Upload schedule**. Pick a screenshot, a photo or a PDF, or several of them at once. Iskwirrel reads the subjects, days, times, rooms and teachers, and shows you the classes it found. After you choose **Save**, it throws each of them into its place in your week. Tap the screen to skip the show. For a new term, choose **Upload schedule** under **+** or **Manage**. Before you save, you choose if the classes you have now stay or go to the archive.

**Your lessons.** Go to **Reviewers** or **Quizzes** and choose **Upload a file**. Pick a PDF, a PowerPoint (`.ppt` or `.pptx`), a Word file (`.docx`) or photos of the pages. What is in it becomes a short lesson to read, written in paragraphs, with key terms, flashcards and a quiz. If you upload from **Quizzes**, you can start the quiz right after you save.

You can also drop a file on the page, or paste a screenshot with Ctrl+V.

**Check it before it is saved.** A picture can be misread, so nothing is saved by itself:

- While a file is read, you see how far it is. You can cancel at any time.
- Then you see the result. A schedule stands next to your picture, as a list or as the week it will become. A lesson can be read through, with its key terms.
- Under **Please check** are the classes that were hard to read, and those whose name, day or time is missing. Choose **Yes** if one is right, or fix it.
- You can change, remove or add anything: names, times and rooms, or terms and their meanings.
- **Save** keeps it, and **Discard** leaves everything as it was. Both can be undone for a few seconds.
- If you leave the page, the result waits for you on that device. A line on the other pages leads back to it.

What to expect:

- Screenshots and PDFs are read best. For a photo, hold the phone straight above the page, in good light.
- Blurry pictures can be read too. A little out of focus, or a small copy from a chat, is mostly fine. The more a schedule is blurred or shaken, the more classes stand under **Please check**. In a blurry lesson, look for wrong words. If too little of a picture can be trusted, Iskwirrel says so and tells you how to get a better one.
- Handwriting cannot be read. Small, pale or decorative letters are often misread.
- Files with headings, bold terms and sentences like "Osmosis is ..." give the best reviewers. So do plain lists with one term and its meaning on each line.
- Files with a password and older Word files (`.doc`) cannot be opened. Save a copy without the password, or as `.docx` or PDF.
- Reading happens on your own device, so a long scanned file can take some minutes on a phone.
- When Iskwirrel runs from a website, it saves its reading tools (about 9 MB) the first time you are online. After that, uploads work without internet too. **Settings** shows whether they are ready.

## What it does

- **Home** greets you under the sky of the hour, with one line about your day. Below it are today's classes, your to-dos and what to review next.
- **Schedule** shows your week. Every class is a box with its name, time and room. Tap a class to edit, archive or delete it.
- **On a phone**, the whole week fits on the screen. Long names are shortened to a code, which you can change under **Settings**, **Subjects**. Choose **Day** to see one day at a time.
- **Days** have a column each. If your classes repeat, choose **Joined days** in **Settings**, and days with the same classes share one column, such as **MTH**, **TF** and **WED**.
- **Manage**, on the Schedule page, lists all your classes. Archive or delete one or all of them. An archived schedule can be renamed and restored at any time.
- **To do** is next to your classes. Type a to-do the way you would say it, like `Math quiz fri 3pm`, and the date is filled in for you.
- **Reviewers** explain your lesson topic by topic, in short paragraphs: first what the topic is about, then its ideas, one leading to the next. The key terms are marked in the text. Lists, steps and tables stay lists, steps and tables only where they are easier to read that way. Under a topic can stand **In real life**, one paragraph with examples of where you meet the idea, at home or at work. What a long text says besides waits under **More from the lesson**. **Key terms** shows only the terms and their meanings, and you can hide the meanings to test yourself. There are flashcards too, and you can edit, share, print, archive or delete a reviewer. **View** opens it.
- **Quizzes** come from your reviewers, so there is nothing to write. They keep to what that one lesson says: every question and every right answer comes from it, and the wrong answers are made from its other terms, meanings, names and numbers. The examples from real life are never asked. A quiz mixes questions about what a thing is, what it does and how it differs from the others, and the harder it is, the more you have to compare. Tap **Start**, then choose how long it is (5, 10 or 20 questions), how hard (**Easy**, **Average** or **Difficult**) and which kinds of questions: multiple choice, true or false, identification and enumeration. For two seconds you see the squirrel making it. Tap to begin at once. A quiz begins with the terms you know least, and after a wrong answer it tells you what is right. Passing is 75%.
- **Settings** has your name, the theme, the animations, the days in the timetable, your account, your subjects and your backups.

After you archive or delete something, **Undo** stays on the screen for a few seconds. **Restore a backup** first shows what is in the file.

To put your week on paper, open **Schedule** on a computer and press Ctrl+P. It fits on one page.

## No file? Paste the text

You can also paste text from a registration form, a chat or a document. The app shows what it understood before it saves anything.

For a schedule, choose **Add a class yourself** on the empty Schedule page, or **Add a class** under **Manage** if you already have classes. Then choose **Paste many classes as text** and put one class on each line:

```
Math MWF 8:00-9:30 AM Rm 204
Biology TTh 1-2:30pm Lab 2
```

For a reviewer, choose **+**, then **Paste notes**:

```
Cell Biology
Nucleus - holds the DNA
Ribosome: builds proteins
Stages of mitosis:
- Prophase
- Metaphase
```

## Good to know

- Without an account, your work is only in this browser, and clearing the browser data also clears Iskwirrel. Back up to a file now and then, and always before you change browsers or devices.
- It cannot remind you while it is closed.
- Reviewers and quizzes are put together from the words of your own file, by fixed rules and not by AI. Where the rules are not sure how a sentence goes, they quote your file. If a reviewer has a mistake, its quiz will too.
- A quiz can be shorter than you asked for. Each fact is asked twice at most, so a lesson with few facts gives few questions.
- A long file is shortened. The reviewer keeps the sentences of every topic that say most.
- What is under **In real life** is not from your file. It comes from a collection that was written for this app, with more than 3,600 examples of where a thing is used and more than 3,700 comparisons with something you know. Iskwirrel looks for what fits the term and the lesson. Where nothing fits, nothing is shown. An example helps you to understand, but your lesson is what counts. To change one, open **Edit** and write your own under **In real life**, or empty the box to have none.
- A new version explains the reviewers you already have in the new way too. Only what it reads better in a file, such as tables, columns and the headings of small parts, needs that file to be uploaded again.
- It has been checked in Chrome, Edge and Firefox on a Windows computer, and an earlier version was used on an Android phone. It has not been tried in Safari (iPhone, iPad and Mac) yet.

## If you change the code

It is plain HTML, CSS and JavaScript, with nothing to install or build. Edit a file, then refresh the page.

| File or folder | What is in it |
|---|---|
| `js/logic.js` | Dates, the timetable, reading pasted text, checking answers |
| `js/language.js` | Whole sentences and questions out of a term and its meaning |
| `js/explain.js`, `js/lesson.js` | The lesson of a reviewer: `explain.js` makes sentences and paragraphs, `lesson.js` puts them in order and decides what stands open |
| `js/quiz.js`, `js/questions.js` | The quiz: `quiz.js` decides what to ask and mixes it, `questions.js` has the forms of the questions with their wrong answers |
| `js/life.js`, `js/life/` | The examples from real life. Each entry in `js/life/` has the names of a thing, then ` = ` and a comparison. The next line begins with `=> ` and says where the thing is at work. Add an entry for a term that has none, or change one. How the lines work is explained in `js/life.js`, and `node --test` checks their form. |
| `js/core.js` | Drawing screens, handling taps, moving between pages |
| `js/store.js` | Saving, backing up and restoring data |
| `js/squirrel.js`, `css/squirrel.css` | The squirrel's drawing, poses and movement |
| `js/show.js` | The squirrel throwing new classes into the timetable |
| `js/journey.js`, `css/tour.css` | The introduction's school day from morning to night, and how the squirrel walks through it |
| `js/account/` | Online accounts. `keys.js` has your two keys, `rules.json` the rules for the database, `login.js` signs people up and in, and `sync.js` keeps their work the same on all devices. |
| `js/parts.js` | Pieces shared by several screens, such as the action buttons |
| `js/making.js` | The picture for while a file is read or a quiz is made. Its styles are in `css/upload.css`. |
| `js/screens/` | One file for each screen. `schedule.js` draws the timetable, and `manage.js` has the class card, the Manage page and the archive. `reviewers.js` is the list of reviewers, `summary.js` one of them to read, and `editor.js` the page to change it. `tour.js` has the five steps of the introduction, and `account.js` the pages to sign up and log in. `upload.js` has the upload buttons and what is seen while a file is read, and `check.js` the page where the result is checked, saved or discarded. |
| `js/reading/` | Reading uploads. A schedule goes through `picture.js` (finds the writing and the lines), `words.js` (reads it, with `letters.js` for the letters and `sense.js` for what they most likely say) and `timetable.js` (makes classes of them). A lesson goes through `office.js`, `pages.js` (with `drawn.js` for the lines of tables and the dots of lists) or `scan.js`, then `reviewer.js`, which finds the terms and writes the notes: `# Topic`, `## Part of that topic`, paragraphs and `- ` points. `reader.js` runs it all. |
| `vendor/` | The reading tools made by others, the network in `letters.js`, and `build.js`, which packed them |
| `js/sample.js` | The sample data |
| `css/base.css`, `css/screens.css`, `css/study.css`, `css/upload.css` | Colors, text, buttons and forms, then the layout of each screen, then reviewers and quizzes, then uploads and their check |
| `sw.js` | The offline copy. If you add a file to the app, add it to the list here too. For a new version, raise the number of `CACHE` here and of `Isk.VERSION` in `js/core.js`. If you change a file in `vendor/`, raise the number of `TOOLS`. |
| `tests/` | Checks you can run with `node --test` |
| `promo/` | Pictures for social media: a post, a story and a wide one, in Taglish and in English. The app itself does not use them. They are made from `promo/source/poster.html`. |

## Credits

The fonts are Gabarito, Atkinson Hyperlegible Next and Kalam, used under the SIL Open Font License (see `assets/fonts/OFL.txt`). Uploads are read with Tesseract OCR, PDF.js, fflate and a small network from PaddleOCR that was trained further on blurry class schedules and lessons (see `vendor/LICENSES.txt`). The squirrel, scenery and icons were drawn for this app.
