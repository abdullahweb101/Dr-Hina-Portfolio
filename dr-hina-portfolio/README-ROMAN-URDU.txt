DR HINA MURTAZA — WEBSITE SETUP (ROMAN URDU)
================================================

FOLDER STRUCTURE
----------------
dr-hina-portfolio/
  index.html
  admin.html
  styles.css
  app.js
  admin.js
  config.js
  supabase-setup.sql
  assets/
    images/
      dr-hina-murtaza.png
  README-ROMAN-URDU.txt

1) GITHUB PAR UPLOAD
--------------------
- ZIP extract karein.
- dr-hina-portfolio folder ke ANDAR ki tamam files/folders repository ke root mein upload karein.
- index.html root mein hona chahiye (nested folder ke andar nahi).
- Commit changes karein.

2) CLOUDFLARE
-------------
- Framework preset: None
- Build command: blank
- Build output directory: /
- Deployment ke baad homepage open karein.
- Admin login page: https://YOUR-SITE-DOMAIN/admin.html

3) SUPABASE
-----------
- config.js mein project URL aur publishable key already set hain.
- Frontend mein sirf publishable/anon key use hoti hai. service_role/secret key kabhi config.js mein na dalein.
- Agar aap ne pehle schema SQL run kar liya hai, poora SQL dobara chalana zaroori nahi.
- Supabase > SQL Editor mein neeche wala authorization query run karein:

  insert into public.admin_users (user_id)
  select id
  from auth.users
  where lower(email) = lower('drhinajanjua@gmail.com')
  on conflict (user_id) do nothing;

- Verify karne ke liye:

  select u.email, u.id,
         (a.user_id is not null) as is_admin
  from auth.users u
  left join public.admin_users a on a.user_id = u.id
  where lower(u.email) = lower('drhinajanjua@gmail.com');

- is_admin true aana chahiye.
- Agar query zero rows return kare, pehle Authentication > Users mein doctor ka account create/confirm karein.

4) ADMIN LOGIN
---------------
- /admin.html open karein.
- Doctor ka Supabase Auth email aur password enter karein.
- Admin dashboard sirf admin_users table mein listed accounts ko milega.
- Public website /index.html par hi rahegi; admin page par login form alag page hai.

5) PHOTO
--------
- Doctor portrait file: assets/images/dr-hina-murtaza.png
- Image transparent background ke saath use hui hai.
- CSS mein image ko contain mode diya gaya hai, is liye full portrait crop/stretch nahi hona chahiye.

IMPORTANT PRIVACY
-----------------
- Patient names, phone numbers, reports, scans ya identifiable clinical photos public website par upload na karein.
- Patient photos/case details sirf documented consent aur suitable privacy safeguards ke baad.
- Supabase RLS policies ko production use se pehle test karein.
- Publishable key public hoti hai; service_role key secret hoti hai aur kabhi browser code mein nahi honi chahiye.

NOTE
----
Admin login ka access SQL authorization aur Supabase Auth dono par depend karta hai.
Agar login ke baad "not authorised" aaye, is_admin verification query ka result check karein.


ADMIN LOGIN FLOW (UPDATED)
--------------------------
1. Website ke footer ya navigation mein Admin link par click karein.
2. admin.html khulega aur sab se pehle sirf Admin sign in form nazar aayega.
3. Email aur password enter karke Sign in securely par click karein.
4. Dashboard sirf tab khulega jab Supabase login successful ho aur us user ka UUID
   public.admin_users table mein maujood ho.
5. Har nayi admin.html visit par login form dobara show hoga. Purana browser session
   automatically clear kiya jata hai.

IMPORTANT:
- GitHub repository ke ROOT mein index.html, admin.html, styles.css, app.js,
  admin.js, config.js, supabase-setup.sql aur assets/ folder upload karein.
- Supabase project URL aur publishable/anon key config.js mein hon.
- Service role / secret key kabhi config.js ya frontend mein na rakhein.
- Admin account ko public.admin_users table mein authorize karna zaroori hai.
- Patient-identifying data ya records public portfolio mein upload na karein.
