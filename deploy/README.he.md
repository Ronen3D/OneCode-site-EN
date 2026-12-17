# העברת האתר לכתובות החדשות

**המטרה:**
- `https://onecodeworks.com/` יציג את האתר באנגלית.
- `https://onecodeworks.com/site-HE/` יציג את האתר בעברית.
- הכתובות הישנות (`/demos/site-en/...` ו-`/demos/site/...`) יפנו אוטומטית (301) לכתובות החדשות, כך שקישורים ישנים ודירוג בגוגל לא ילכו לאיבוד.

כל השינויים נעשים בשרת (cPanel ב-SPD). מכיוון שאין כרגע גישת FTP, ההוראות כתובות עבור **File Manager** של cPanel. עם FTP זה עובד באותו אופן.

> כל הנתיבים באתרים יחסיים, ולכן אפשר להעתיק את התיקיות כמו שהן לכל מיקום, בלי לשנות קוד.

## לפני שמתחילים

1. **גיבוי:** ב-File Manager סמנו את `public_html`, לחצו Compress ושמרו את ה-zip בצד. אם `public_html/.htaccess` קיים, הורידו גם עותק שלו.
2. בדקו מה גורם כיום להפניה מהדומיין הראשי ל-`/demos/site`:
   - **cPanel ← Domains ← Redirects:** אם מופיעה שם הפניה של `onecodeworks.com` ל-`/demos/site`, מחקו אותה (בשלב 4).
   - או **`public_html/.htaccess`:** אם יש בו שורת `Redirect` או `RewriteRule` שמפנה ל-`demos/site`, היא תימחק בשלב 4.

## שלב 1: האתר העברי לכתובת `/site-HE/`

1. ב-File Manager היכנסו ל-`public_html/demos/`.
2. סמנו את התיקייה `site` ולחצו **Copy**. ביעד כתבו `/public_html/site-HE`.
   (מעתיקים ולא מעבירים, כדי שהכתובת הישנה תמשיך לעבוד עד שההפניות יוגדרו.)
3. החליפו בתוך `public_html/site-HE/` את `robots.txt` ואת `sitemap.xml` בגרסאות המעודכנות מהריפו העברי (`OneCode-site-HE/site/`). הן מצביעות כבר על `/site-HE/`.
4. בדיקה: פתחו את `https://onecodeworks.com/site-HE/` ועברו על כמה עמודים.

## שלב 2: האתר האנגלי לשורש הדומיין

1. העלו את **התוכן** של התיקייה `site/` מהריפו הזה (לא את התיקייה עצמה) ישירות לתוך `public_html/`.
   - הדרך הנוחה: דחסו את תוכן `site/` ל-zip, העלו אותו ל-`public_html` ולחצו Extract.
   - אל תמחקו את `demos/`, את `site-HE/` או קבצים אחרים שכבר נמצאים ב-`public_html` (למשל `cgi-bin`, `.well-known`).
2. בדיקה: `https://onecodeworks.com/index.html` אמור להציג את האתר באנגלית, עם אזור החדשות החדש.

## שלב 3: הקובץ `.htaccess` בשורש

1. פתחו לעריכה את `public_html/.htaccess`, או צרו אותו אם אינו קיים (הגדירו את File Manager להציג קבצים נסתרים: Settings ← Show Hidden Files).
2. הדביקו בראש הקובץ את התוכן של `deploy/root.htaccess` מהריפו הזה.
3. **אל תמחקו** שורות קיימות ש-cPanel הוסיף, למשל הגדרות גרסת PHP או `# BEGIN cPanel-generated`.

## שלב 4: ביטול ההפניה הישנה

מחקו את ההפניה הישנה מהדומיין הראשי ל-`/demos/site` שמצאתם בשלב "לפני שמתחילים".

## שלב 5: בדיקות

| כתובת | מה אמור לקרות |
|---|---|
| `https://onecodeworks.com/` | האתר באנגלית |
| `https://onecodeworks.com/site-HE/` | האתר בעברית |
| `https://onecodeworks.com/demos/site-en/blog/` | הפניה ל-`https://onecodeworks.com/blog/` |
| `https://onecodeworks.com/demos/site/about/` | הפניה ל-`https://onecodeworks.com/site-HE/about/` |
| `https://onecodeworks.com/site-he/` | הפניה ל-`https://onecodeworks.com/site-HE/` |
| `https://onecodeworks.com/press/` | רשימת עותקי הארכיון של הכתבות |

אם משהו לא עובד: החזירו את `.htaccess` מהגיבוי, והאתר יחזור למצבו הקודם.

## אחרי שהכול עובד

- אפשר למחוק את `public_html/demos/site` ואת `public_html/demos/site-en`. ההפניות ימשיכו לעבוד גם בלעדיהן.
- ב-Google Search Console כדאי לשלוח את `https://onecodeworks.com/sitemap.xml` ואת `https://onecodeworks.com/site-HE/sitemap.xml`.

## עדכון שוטף של בדיקת זמינות הכתבות

האתר בודק בכל לחיצה על "Read the full article" אם העיתון זמין. כתבה שהוסרה אבל האתר שלה עדיין עונה (עמוד 404 או הפניה לעמוד הבית) מזוהה רק ע"י הסקריפט:

```
python tools/press/check_press_links.py
```

הסקריפט מעדכן את `site/data/press-status.json`. אחרי ההרצה מעלים את הקובץ הזה לשרת, לנתיב `public_html/data/press-status.json`. מומלץ להריץ אחת לכמה חודשים.

## אחרי שינויים באתר (למפתח)

- **תפריט או כותרת תחתונה:** אם שיניתם אותם, הריצו `python tools/site/sync_layout.py`. הסקריפט מעדכן את כל העמודים מתבנית אחת.
- **כתבה, פרויקט או עמוד חדש:** הריצו `python tools/site/build_meta.py`. הסקריפט מעדכן את הכותרת, התיאור ותמונת השיתוף (מה שמופיע כששולחים קישור בוואטסאפ).
- **עמוד "הדף לא נמצא":** `.htaccess` מפנה כל כתובת חסרה ל-`/404.html` באנגלית, גם תחת `/site-HE/`. אם רוצים עמוד שגיאה בעברית, אפשר לשים בתיקייה `site-HE` קובץ `.htaccess` עם השורה `ErrorDocument 404 /site-HE/404.html`. אבל קודם צריך לעדכן את עמוד השגיאה העברי לנתיבים שמתחילים ב-`/site-HE/`.
