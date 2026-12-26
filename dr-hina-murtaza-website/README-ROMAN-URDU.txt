DR HINA MURTAZA - WEBSITE SETUP (ROMAN URDU)

FOLDER KE ANDAR:
- index.html: public doctor portfolio website
- styles.css: complete responsive design
- app.js: public content, approved reviews, review submission
- admin.html: private admin login/dashboard
- admin.js: login, admin verification, content upload, moderation
- config.js: Supabase project URL aur publishable key
- supabase-setup.sql: database tables, RLS policies, image storage bucket
- assets/images/dr-hina-murtaza.png: original photo ka background-removed cutout

IMPORTANT PHOTO NOTE:
Is package ki portrait original uploaded photo se banayi gayi hai. Face aur kapray AI se replace nahi kiye gaye. Background segmentation automatic hai, is liye hair/edge ke aas paas choti imperfections ho sakti hain. Website mein yehi PNG use ho rahi hai.

1) GITHUB PAR UPLOAD
- ZIP extract karein.
- Folder ke andar ki tamam files aur assets folder apni GitHub repository ke root mein upload karein.
- index.html root par hona chahiye, kisi extra nested folder ke andar nahi.

2) SUPABASE
- Supabase project open karein.
- SQL Editor > New query.
- supabase-setup.sql ka poora code paste karke Run karein.
- Authentication > Users mein doctor ka account create/confirm karein.
- SQL Editor mein ye query run karein:

INSERT INTO public.admin_users(user_id)
SELECT id FROM auth.users
WHERE lower(email)=lower('drhinajanjua@gmail.com')
ON CONFLICT (user_id) DO NOTHING;

- Check karein:

SELECT u.email, u.id, a.user_id
FROM auth.users u
LEFT JOIN public.admin_users a ON a.user_id=u.id
WHERE lower(u.email)=lower('drhinajanjua@gmail.com');

admin_users.user_id mein UUID aana chahiye.

3) CONFIG.JS
- Is package mein pehle se aapka project URL aur publishable key maujood hai.
- Publishable/anon key frontend mein allowed hai jab RLS policies active hon.
- service_role, sb_secret ya database password kabhi frontend mein na daalein.

4) CLOUDFLARE PAGES
- GitHub repository ko Cloudflare Pages se connect karein.
- Framework preset: None
- Build command: blank
- Build output directory: /
- Deploy karein.

5) WEBSITE
- Public website: aapka Cloudflare Pages domain
- Admin: aapka Cloudflare Pages domain/admin.html

ADMIN SECURITY
- Sirf woh Auth users admin honge jinka UUID public.admin_users mein explicitly maujood hai.
- Kisi ko admin banana ho to pehle Auth user create karein, phir uska exact UUID admin_users mein insert karein.
- Admin password ya secret key kisi ke saath share na karein.

CLINIC DETAILS
Clinic/hospital ka naam, address, timings aur appointment availability abhi provide nahi ki gayi, is liye website par invent nahi ki gayi. Confirm hone par add karein.

MEDICAL PRIVACY
Patient-identifiable images, reports, scans, medical records ya sensitive details upload na karein jab tak documented consent, privacy safeguards aur required legal compliance confirm na ho.
Reviews public submit kar sakte hain, lekin admin approval ke baad hi website par dikhte hain.

CURRENT LIMITATIONS
- Existing content ko edit karne ka feature is release mein nahi; correction ke liye delete/recreate karein.
- Admin dashboard profile photo replace nahi karta; photo is package ke assets/images folder mein fixed hai.
- Clinic address/timings abhi pending hain.
- Deployment ke baad admin login, uploads, public review submission aur moderation ko live test karein.
