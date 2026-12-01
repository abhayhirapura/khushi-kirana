# खुशी किराना — पेमेंट और UPI सेटअप गाइड (Payment Setup Guide in Hindi)

खुशी किराना सिस्टम में दो प्रकार के डिजिटल पेमेंट विकल्प मौजूद हैं:
1. **Direct Merchant UPI (सीधे आपके बैंक खाते में — 0% शुल्क)** *(छोटी व मध्यम किराना दुकान के लिए सबसे बेहतर)*
2. **Razorpay Payment Gateway (ऑनलाइन कार्ड / नेटबैंकिंग / ऑटो-UPI — ~2% शुल्क)** *(वैकल्पिक)*

---

## भाग 1: Direct Merchant UPI सेटअप कैसे करें? (Owner Login से)

> **सुरक्षा नियम:** केवल **Owner (दुकान मालिक)** ही UPI ID और पेमेंट सेटिंग बदल सकते हैं। कोई भी स्टाफ या कैशियर इसे नहीं बदल सकता।

1. Shopkeeper Portal में Owner आईडी से लॉगिन करें।
2. **Owner & Business Tools -> Store Settings & UPI** में नीचे **Owner Payment & Direct Merchant UPI Settings** पर जाएं।
3. अपनी दुकान के असली बैंक से जुड़ा **Merchant UPI ID (VPA)** भरें — उदाहरण: `xxxxxxxxxx@ybl` या `khushikirana@okaxis` *(हमने सुरक्षा के लिए कोई नकली UPI ID पहले से नहीं भरी है)*।
4. **Payee Name** में `Khushi Kirana` (या जो नाम बैंक ऐप में दिखता है) लिखें।
5. (वैकल्पिक) अपनी दुकान के PhonePe/GPay/BharatPe मर्चेंट QR कोड की फोटो अपलोड करके उसका URL डालें।
6. **Enable Direct Merchant UPI Checkout** पर टिक करें और **Save Payment Settings (Owner Only)** दबाएं।

### ग्राहक के लिए यह कैसे काम करता है?
- चेकआउट में ग्राहक को **Direct Merchant UPI (Zero Fee)** विकल्प दिखता है।
- ऑर्डर बनने पर सिस्टम ग्राहक को **ऑर्डर-विशिष्ट UPI पेमेंट लिंक** (`upi://pay?pa=...&am=...&tn=KK-...`) देता है और Status **PENDING** रखता है।
- ग्राहक भुगतान करके अपना **12-अंकों का UTR / Ref No.** डाल सकता है — **फिर भी ऑर्डर PENDING ही रहता है**।
- जब आप अपने मोबाइल के बैंक/PhonePe/GPay ऐप में पैसा आना देख लें, तभी **Confirm UPI Received** पर क्लिक करें।
- **नकली/दोहरे UTR से सुरक्षा:** एक बार इस्तेमाल हो चुका UTR नंबर दूसरे ऑर्डर में दोबारा स्वीकार नहीं होगा।

---

## भाग 2: यदि बाद में Razorpay (ऑटोमैटिक ऑनलाइन गेटवे) चालू करना हो

यदि आप क्रेडिट कार्ड, डेबिट कार्ड, या ऑटो-कन्फर्म UPI चाहते हैं:
1. **razorpay.com** पर दुकान के नाम, PAN, बैंक खाता और (यदि हो तो) GSTIN/Shop Act लाइसेंस के साथ KYC पूरा करें।
2. Razorpay Dashboard -> **Settings -> API Keys** से Live `Key ID` और `Key Secret` जनरेट करें।
3. Dashboard -> **Webhooks** में `https://<your-api>/api/v1/payments/webhooks/razorpay` जोड़कर `Webhook Secret` बनाएं (`payment.captured`, `payment.failed`, `refund.processed` चुनें)।
4. सर्वर के `.env` में `PAYMENT_MODE=live` व तीनों चाबियां डालकर रीस्टार्ट करें और Owner Settings में **Enable Razorpay Gateway** चालू करें।
5. **ध्यान दें:** Razorpay पर लगभग **2% + 18% GST (~2.36%)** पेमेंट गेटवे शुल्क लगता है और पैसा सामान्यतः **T+2 कार्यदिवसों** में बैंक में आता है, जबकि **Direct Merchant UPI पर शुल्क ₹0** होता है और पैसा तुरंत बैंक में आता है। सेटअप के लिए आप **Setup Wizard (Step 4)** या **Store Settings & UPI** दोनों में से किसी का भी उपयोग कर सकते हैं।
