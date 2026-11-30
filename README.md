Install করবেন যেভাবে
ZIP ফাইলটা download করুন। তার ওপর right-click → Extract All → Extract চাপুন।
Chrome-এর address bar-এ chrome://extensions লিখে Enter চাপুন। Edge হলে লিখবেন edge://extensions।
Developer mode চালু করুন। Chrome-এ এটা সাধারণত ওপরে ডানে থাকে, Edge-এ বাম পাশে।
Load unpacked চাপুন। যে image-downloader folder-এর ভেতরে সরাসরি manifest.json আছে, সেটা select করুন।
Toolbar-এর puzzle আইকনে চাপ দিয়ে extension-টা pin করুন।

Extract করা folder-টা পরে মুছবেন না বা সরাবেন না, তাহলে extension আর কাজ করবে না।

ব্যবহার
পেজের অনেক ছবি: ওয়েবসাইট খুলে extension-এর আইকনে চাপুন। নতুন tab-এ ছবিগুলো আসবে। ছবি select করুন, Format বেছে নিন, তারপর Download বা ZIP download চাপুন।
একটা ছবি: ছবির ওপর right-click → ছবি download করুন → format বেছে নিন।
যা যা আছে
Format: Original, JPG, PNG, WEBP ও PDF (প্রতিটি ছবির আলাদা PDF)
নিয়ন্ত্রণ: JPG, WEBP ও PDF-এর quality, সর্বোচ্চ width (ছোট করার জন্য) এবং নিজের পছন্দের ফাইলের নাম
ছবি খোঁজা: সাধারণ ছবি, background ছবি, SVG ইত্যাদি
Filter: size, ধরন ও নাম বা link দিয়ে
অন্যান্য: ছবির link copy করা, আর scroll করে পরে load হওয়া ছবি আনা
পরীক্ষার ফল

Linux-এর Chromium ব্রাউজারে একটা test পেজ দিয়ে পরীক্ষা করেছি:

ZIP ও format: পাঁচটি ছবি পাওয়া গেছে, আর পাঁচটি format-এর প্রতিটিতে ZIP ঠিকভাবে তৈরি হয়েছে। এই অংশে ফাইল disk-এ save না করে সরাসরি যাচাই করেছি।
আসল download: একটি ছবি দিয়ে করা download সম্পূর্ণ হয়েছে।
যা পরীক্ষা হয়নি: আসল right-click menu, scroll বাটন, Windows, Edge এবং Facebook-এর মতো কোনো আসল ওয়েবসাইট। Right-click-এর পরের download অংশটা আলাদাভাবে চালিয়ে দেখেছি।
সীমাবদ্ধতা
"যেকোনো ছবি" পাওয়ার নিশ্চয়তা নেই। কিছু সুরক্ষিত ছবি, canvas-এ আঁকা ছবি বা map-এর মতো টুকরো করা ছবি না-ও আসতে পারে।
পেজে ছোট সংস্করণ দেখানো থাকলে অনেক সময় সেটাই পাওয়া যায়। বড় ছবি চাইলে আগে ছবিটা বড় করে খুলুন, তারপর scan করুন।
ছোট ছবি না দেখালে Min width ও Min height-এ 0 দিন।
Animated GIF বা WEBP অন্য format-এ নিলে animation থাকবে না। Animation রাখতে Original বেছে নিন।
ছোট ছবিকে PNG বানালে বা quality বাড়ালে ছবি আরও পরিষ্কার হবে না।
একসাথে অনেক ছবি আলাদা করে নামালে ব্রাউজার অনুমতি চাইতে বা বারবার save window দেখাতে পারে। তখন ZIP download সহজ হবে।
এই extension সব ওয়েবসাইটের ছবি পড়ার অনুমতি নেয়। অন্যের ছবি ব্যবসায় বা নিজের পোস্টে ব্যবহারের আগে মালিকের অনুমতি নিন।

Install করার পর কোথাও আটকে গেলে বা কোনো সাইটে ছবি না এলে, error-এর screenshot পাঠান।
