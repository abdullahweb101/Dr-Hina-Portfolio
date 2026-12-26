DR. HINA MURTAZA PORTFOLIO WEBSITE
Roman Urdu setup guide

IMPORTANT:
Ye starter website hai. Live karne se pehle Supabase setup, admin test aur content review zaroor karein.
Kisi bhi patient ka naam, phone, face, report, scan ya pehchan wali detail public na karein. Patient ki image ya case details sirf documented consent aur relevant privacy rules ke mutabiq share karein.

PART A - GitHub aur Cloudflare
1. GitHub par login karein.
2. New repository banayein: dr-hina-portfolio
3. Is ZIP ke andar ki tamam files repository ke root mein upload karein.
4. Cloudflare Dashboard > Workers & Pages > Create > Pages > Connect to Git.
5. Apni dr-hina-portfolio repository select karein.
6. Framework preset: None.
7. Build command khaali chhorein.
8. Build output directory: /
9. Deploy karein.

PART B - Supabase project
1. https://supabase.com par account banayein.
2. New project create karein. Database password safe jagah likh lein.
3. Project Settings > API par jayein.
4. Project URL aur anon/public key copy karein.
5. GitHub mein config.js kholein aur:
   SUPABASE_URL mein Project URL paste karein.
   SUPABASE_ANON_KEY mein anon/public key paste karein.
6. Save/commit karein. Cloudflare auto deploy karega.

IMPORTANT SECURITY:
Sirf anon/public key frontend config.js mein use hogi.
service_role key, database password ya secret key kabhi bhi HTML/JS/GitHub mein paste na karein.

PART C - Database aur admin account
1. Supabase > Authentication > Providers mein Email provider enabled rakhein.
2. Authentication > Users > Add user se Dr Hina ka account create karein:
   Email: drhinajanjua@gmail.com
   Password: ek strong, unique password jo sirf Dr Hina ko maloom ho.
3. Supabase > SQL Editor > New query kholein.
4. supabase-setup.sql ka poora code paste karke RUN karein.
5. Authentication > Users mein Dr Hina ke user record par click karein aur UUID copy karein.
6. SQL Editor mein ye query apne UUID ke sath run karein:
   insert into public.admin_users (user_id) values ('PASTE-UUID-HERE');
7. Ab https://YOUR-SITE/admin.html open karke login test karein.

PART D - Admin ka istemal
1. Admin URL: https://YOUR-SITE/admin.html
2. Gmail aur password se login karein.
3. Add content mein type choose karein:
   Professional update / Case study / Blog / Gallery image
4. Title, summary, details aur optional image add karein.
5. Publish immediately checked ho to publish hoga; unchecked ho to draft rahega.
6. Manage content se content delete kar sakti hain.
7. Patient Reviews se submitted reviews approve ya delete kar sakti hain.

LIMITATIONS OF THIS STARTER:
- Is first release mein content edit form abhi shamil nahi; ghalat post ko delete karke dobara add karna hoga.
- Profile photo ke liye placeholder diya gaya hai; photo upload karke aglay version mein profile setting add ki ja sakti hai.
- Clinic name aur hospital details abhi add nahi ki gayin kyun ke confirm nahi.
- Sitemap mein dynamic blog/case URLs abhi generate nahi hote; advanced SEO publishing ke liye aglay version mein individual crawlable pages aur sitemap automation add karna hoga.
- Free plan ki storage/bandwidth limits hoti hain. Supabase dashboard mein usage monitor karein aur apne data ka backup rakhein.
- Public image bucket mein sirf public portfolio material rakhein. Private patient files ke liye ye bucket munasib nahi.

WHATSAPP:
Appointment link uses +92 332 8752807.
WhatsApp par appointment ki availability doctor/clinic se confirm karni hogi.
