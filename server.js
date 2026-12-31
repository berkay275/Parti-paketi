/**
 * ============================================================================
 * PARTİ PAKETİ (3'Ü 1 ARADA) — RENDER NODE.JS + SOCKET.IO + GEMINI AI SUNUCUSU
 * ============================================================================
 * Oyunlar:
 *   1) 🎭 Blöf (Uydurmasyon / Gerçeği Bul)
 *   2) 😜 Emoji (Emoji Bilmece Yarışı)
 *   3) 👉 En Çok Kim? (Oylama & İfşa)
 *
 * Özellikler:
 *   - 4 haneli oda kodu ve davet linki ile canlı çoklu oda
 *   - Aynı odada lobiye dönüp 3 oyun arasında anında geçiş
 *   - Sunucu taraflı gizlilik (gerçek cevaplar ve oylar açılma anına kadar gizli kalır)
 *   - Güvenli /api/ai-generate ucu (GEMINI_API_KEY sadece Render ortam değişkeninde)
 *   - Hem parti_paketi.html hem de index.html dosya adını otomatik tanır
 */

const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.use(express.json({ limit: '1mb' }));

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = 'gemini-3-flash-preview';

// ============================================================================
// 1. ZENGİN TÜRKÇE İÇERİK HAVUZLARI (BLÖF, EMOJİ, EN ÇOK KİM?)
// ============================================================================

const BLOF_BANK = [
  { cat: 'Garip Bilgiler', q: 'Ahtapotların vücudunda tam kaç adet kalp bulunur?', a: '3 kalp', fakes: ['2 kalp', '5 kalp', '7 kalp', '1 dev kalp'] },
  { cat: 'Garip Bilgiler', q: 'Japonya\'da trenlerin ortalama yıllık gecikme süresi yaklaşık ne kadardır?', a: '18 saniye', fakes: ['2 dakika', '45 saniye', '4 dakika', '5 saniye'] },
  { cat: 'Garip Bilgiler', q: 'İskoçya\'nın resmi ulusal hayvanı hangisidir?', a: 'Tek boynuzlu at (Unicorn)', fakes: ['Kızıl geyik', 'Altın kartal', 'Kutup tilkisi', 'Dağ keçisi'] },
  { cat: 'Garip Bilgiler', q: 'Muzlar botanik olarak çilekle değil, hangi bitki grubuyla akraba sayılır?', a: 'Üzümsü meyve (Berry)', fakes: ['Kabakgiller', 'Baklagiller', 'Kök sebzeler', 'Turunçgiller'] },
  { cat: 'Garip Bilgiler', q: 'Eski Mısır\'da firavunların sineklerden korunmak için kölelerin üzerine ne sürdürdüğü bilinir?', a: 'Bal', fakes: ['Zeytinyağı', 'Süt ve un', 'Nar suyu', 'Kil çamuru'] },
  { cat: 'Garip Bilgiler', q: 'Dünya üzerinde en fazla saat dilimine sahip olan ülke hangisidir?', a: 'Fransa (12 saat dilimi)', fakes: ['Rusya', 'ABD', 'Çin', 'Kanada'] },
  { cat: 'Garip Bilgiler', q: 'Bal arıları bir kovandaki diğer arılara yemek kaynağını nasıl tarif eder?', a: 'Sallanan sekiz dansı yaparak', fakes: ['Kanatlarını 3 kez çırparak', 'Koku baloncukları bırakarak', 'Kovan girişinde sıraya girerek', 'Vızıltı tonunu inceltip kalınlaştırarak'] },
  { cat: 'Türkiye & Kültür', q: 'İstanbul\'daki Kapalıçarşı\'nın içinde yaklaşık kaç sokak bulunur?', a: '60\'tan fazla sokak', fakes: ['12 sokak', '25 sokak', '150 sokak', '8 ana cadde'] },
  { cat: 'Türkiye & Kültür', q: 'Osmanlı\'da kahvehanelerde misafire kahvenin yanında su verilmesinin asıl ince anlamı neydi?', a: 'Önce suyu içerse aç olduğunu belli etmek', fakes: ['Kahvenin sıcaklığını ölçmek', 'Masadaki tozu temizlemek', 'Sohbetin bittiğini işaret etmek', 'Fal bakmadan önce ağzı yıkamak'] },
  { cat: 'Türkiye & Kültür', q: 'Dünyada bilinen en eski tapınak kompleksi olan Göbeklitepe hangi ilimizdedir?', a: 'Şanlıurfa', fakes: ['Gaziantep', 'Mardin', 'Adıyaman', 'Diyarbakır'] },
  { cat: 'Türkiye & Kültür', q: 'Türkçede "kıyak" kelimesinin çok eski dönemlerdeki ilk anlamlarından biri neydi?', a: 'Acımasız / Sert bakan', fakes: ['Çok pahalı kumaş', 'Hızlı koşan at', 'Altın kesesi', 'Gizli geçit'] },
  { cat: 'Türkiye & Kültür', q: 'Karadeniz\'deki kuş dili (ıslık dili) özellikle hangi ilimizin Kuşköy beldesiyle ünlüdür?', a: 'Giresun', fakes: ['Rize', 'Artvin', 'Trabzon', 'Ordu'] },
  { cat: 'Popüler Kültür', q: 'İlk bilgisayar faresi (mouse) 1964 yılında hangi malzemeden yapılmıştı?', a: 'Ahşap', fakes: ['Bakır levha', 'Sert kauçuk', 'Cam elyafı', 'Pirinç metal'] },
  { cat: 'Popüler Kültür', q: 'Nintendo şirketi 1889 yılında ilk kurulduğunda ne üretiyordu?', a: 'El yapımı oyun kartları', fakes: ['Ahşap saatler', 'Bisiklet zili', 'Porselen bebekler', 'Müzik kutuları'] },
  { cat: 'Popüler Kültür', q: 'Ünlü "Monopoly" oyununun ilk tasarımlarından biri aslında neyi eleştirmek için yapılmıştı?', a: 'Toprak tekelleşmesini', fakes: ['Demiryolu gecikmelerini', 'Banka kuyruklarını', 'Borsa dolandırıcılarını', 'Vergi memurlarını'] },
  { cat: 'Popüler Kültür', q: 'YouTube\'a 2005 yılında yüklenen ilk video nerede çekilmişti?', a: 'Hayvanat bahçesinde', fakes: ['Bir garajda', 'Üniversite kantininde', 'Havaalanında', 'Basketbol sahasında'] },
  { cat: 'Popüler Kültür', q: 'Lego kelimesi Danca "leg godt" ifadesinden gelir; bunun Türkçesi nedir?', a: 'İyi oyna', fakes: ['Üst üste koy', 'Renkli tuğla', 'Küçük ev', 'Hayal kur'] },
  { cat: 'Yemek & Yaşam', q: 'Ketçap 1830\'lu yıllarda Amerika\'da bir dönem ne olarak satılıyordu?', a: 'İlaç / Mide şurubu', fakes: ['Ayakkabı cilası', 'Duvar boyası', 'Saç kremi', 'Gemi yağı'] },
  { cat: 'Yemek & Yaşam', q: 'Havuçlar 17. yüzyıldan önce dünyada en yaygın olarak hangi renkteydi?', a: 'Mor', fakes: ['Mavi', 'Siyah', 'Pembe', 'Gri'] },
  { cat: 'Yemek & Yaşam', q: 'Dünyada en çok çalınan yiyecek maddesi istatistiklere göre hangisidir?', a: 'Peynir', fakes: ['Çikolata', 'Kahve çekirdeği', 'Zeytinyağı', 'Antep fıstığı'] },
  { cat: 'Yemek & Yaşam', q: 'Astronotların uzay istasyonunda yemek yerken kullanmasının yasak olduğu klasik malzeme nedir?', a: 'Tane tuz ve karabiber', fakes: ['Domates sosu', 'Sıcak çay', 'Bal', 'Fıstık ezmesi'] },
  { cat: 'Garip Bilgiler', q: 'Bir insan hayatı boyunca ortalama kaç gününü trafik ışıklarında kırmızıda bekleyerek geçirir?', a: 'Yaklaşık 6 ay', fakes: ['Yaklaşık 10 gün', 'Yaklaşık 2 yıl', 'Yaklaşık 3 hafta', 'Yaklaşık 45 gün'] },
  { cat: 'Garip Bilgiler', q: 'Zürafaların dilleri güneş yanığından korunmak için hangi renktedir?', a: 'Mor-siyah', fakes: ['Parlak sarı', 'Bembeyaz', 'Açık yeşil', 'Turuncu'] },
  { cat: 'Garip Bilgiler', q: 'Venüs gezegeninde bir gün, bir yıldan nasıl farklıdır?', a: 'Bir gün bir yıldan daha uzundur', fakes: ['Bir gün sadece 4 saattir', 'Gece hiç yaşanmaz', 'Yılda sadece 3 gün vardır', 'Güneş kuzeyden doğar'] },
  { cat: 'Garip Bilgiler', q: 'İsviçre\'de tek bir tane beslenmesi yasa dışı kabul edilen sosyal evcil hayvan hangisidir?', a: 'Gine domuzu (Kobay)', fakes: ['Muhabbet kuşu', 'Japon balığı', 'Tavşan', 'Hamster'] },
  { cat: 'Garip Bilgiler', q: 'Kutup ayılarının tüyleri aslında beyaz değildir; derileri hangi renktedir?', a: 'Siyah', fakes: ['Pembe', 'Koyu mavi', 'Kahverengi', 'Gri-yeşil'] },
  { cat: 'Popüler Kültür', q: 'İlk SMS mesajı 1992 yılında gönderildiğinde içinde tam olarak ne yazıyordu?', a: 'Merry Christmas', fakes: ['Hello World', 'Test 123', 'Nasılsın?', 'Beni duyuyor musun?'] },
  { cat: 'Türkiye & Kültür', q: '1930\'larda Ankara\'da açılan ve adını bizzat Atatürk\'ün verdiği ünlü çiftlik hangisidir?', a: 'Atatürk Orman Çiftliği', fakes: ['Anadolu Güneş Çiftliği', 'Bozkır Yeşil Çiftliği', 'Çankaya Üretim Çiftliği', 'Cumhuriyet Tarım Çiftliği'] }
];

const EMOJI_BANK = [
  // Film & Dizi
  { cat: 'Film & Dizi', emojis: '🦁👑🌅', answer: 'Aslan Kral', alts: ['The Lion King'] },
  { cat: 'Film & Dizi', emojis: '🚢🧊💔🎻', answer: 'Titanik', alts: ['Titanic'] },
  { cat: 'Film & Dizi', emojis: '🕷️🧑🕸️🏙️', answer: 'Örümcek Adam', alts: ['Spiderman', 'Spider Man'] },
  { cat: 'Film & Dizi', emojis: '🧙‍♂️💍🌋👁️', answer: 'Yüzüklerin Efendisi', alts: ['Lord of the Rings'] },
  { cat: 'Film & Dizi', emojis: '⚡👓🦉🏰🪄', answer: 'Harry Potter', alts: ['Hary Poter'] },
  { cat: 'Film & Dizi', emojis: '👨‍🔬🚐💎🧪🌵', answer: 'Breaking Bad', alts: ['Breking Bed'] },
  { cat: 'Film & Dizi', emojis: '🦑🟢🔴💰🔫', answer: 'Squid Game', alts: ['Kalamar Oyunu'] },
  { cat: 'Film & Dizi', emojis: '🏦🎭🔫🇪🇸', answer: 'La Casa De Papel', alts: ['Para Soygunu'] },
  { cat: 'Film & Dizi', emojis: '🏫🔔😂👨‍🏫📚', answer: 'Hababam Sınıfı', alts: ['Hababam'] },
  { cat: 'Film & Dizi', emojis: '👽🛸🚲🌕', answer: 'Gora', alts: ['G.O.R.A', 'ET', 'E.T.'] },
  { cat: 'Film & Dizi', emojis: '🐺🌉🕶️🔫🇹🇷', answer: 'Kurtlar Vadisi', alts: ['Kurtlar Vadisi Pusu'] },
  { cat: 'Film & Dizi', emojis: '🚗💨🔥👨‍👩‍👧‍👦', answer: 'Hızlı ve Öfkeli', alts: ['Fast and Furious'] },
  { cat: 'Film & Dizi', emojis: '🎈🏠👴👦🐕', answer: 'Yukarı Bak', alts: ['Up'] },
  { cat: 'Film & Dizi', emojis: '🐠🔍🌊🐢', answer: 'Kayıp Balık Nemo', alts: ['Nemo'] },
  { cat: 'Film & Dizi', emojis: '🐀👨‍🍳🍲🗼', answer: 'Ratatuy', alts: ['Ratatouille'] },
  { cat: 'Film & Dizi', emojis: '🦖🦕🏝️🚙', answer: 'Jurassic Park', alts: ['Jurasik Park'] },
  { cat: 'Film & Dizi', emojis: '🦇🌃🃏🚗', answer: 'Batman', alts: ['Kara Şövalye'] },
  { cat: 'Film & Dizi', emojis: '❄️👸⛄🎵', answer: 'Karlar Ülkesi', alts: ['Frozen'] },
  { cat: 'Film & Dizi', emojis: '🏴‍☠️⛵🧭💀🥃', answer: 'Karayip Korsanları', alts: ['Korsanlar'] },
  { cat: 'Film & Dizi', emojis: '🕵️‍♂️🔍🎻🇬🇧', answer: 'Sherlock Holmes', alts: ['Sherlock'] },

  // Deyim & Atasözü
  { cat: 'Deyim & Atasözü', emojis: '💧💧➡️🌊', answer: 'Damlaya damlaya göl olur', alts: ['Damlaya damlaya gol olur'] },
  { cat: 'Deyim & Atasözü', emojis: '🦁🛌📍', answer: 'Aslan yattığı yerden belli olur', alts: ['Aslan yattigi yerden belli olur'] },
  { cat: 'Deyim & Atasözü', emojis: '🗣️🥈🤫🥇', answer: 'Söz gümüşse sükut altındır', alts: ['Soz gumusse sukut altindir'] },
  { cat: 'Deyim & Atasözü', emojis: '🐱🚫➡️🐭🎉', answer: 'Kedi yokken fareler cirit atar', alts: ['Kedi gidince fareler bayram eder'] },
  { cat: 'Deyim & Atasözü', emojis: '🌳🌱🌀', answer: 'Ağaç yaşken eğilir', alts: ['Agac yasken egilir'] },
  { cat: 'Deyim & Atasözü', emojis: '🔥💨❌', answer: 'Ateş olmayan yerden duman çıkmaz', alts: ['Ates olmayan yerden duman cikmaz'] },
  { cat: 'Deyim & Atasözü', emojis: '🐺🌫️❤️', answer: 'Kurt puslu havayı sever', alts: ['Kurt dumanli havayi sever'] },
  { cat: 'Deyim & Atasözü', emojis: '🍇👀🍇⚫', answer: 'Üzüm üzüme baka baka kararır', alts: ['Uzum uzume baka baka kararir'] },
  { cat: 'Deyim & Atasözü', emojis: '✋✋🧼➡️😁', answer: 'El eli yıkar iki el yüzü', alts: ['El eli yikar'] },
  { cat: 'Deyim & Atasözü', emojis: '🦶🛏️📏', answer: 'Ayağını yorganına göre uzat', alts: ['Ayagini yorganina gore uzat'] },
  { cat: 'Deyim & Atasözü', emojis: '🌹❤️🌵', answer: 'Gülü seven dikenine katlanır', alts: ['Gulu seven dikenine katlanir'] },
  { cat: 'Deyim & Atasözü', emojis: '⏰🐦🪱', answer: 'Erken kalkan yol alır', alts: ['Erken kalkan yol alir'] },
  { cat: 'Deyim & Atasözü', emojis: '🐻🌉👨‍👧', answer: 'Köprüyü geçene kadar ayıya dayı demek', alts: ['Kopruyu gecene kadar ayiya dayi de'] },
  { cat: 'Deyim & Atasözü', emojis: '🐕🌙🗣️', answer: 'İt ürür kervan yürür', alts: ['It urur kervan yurur'] },

  // Şarkılar & Kavramlar
  { cat: 'Şarkı & Müzik', emojis: '💋💋🎤🕺', answer: 'Şımarık', alts: ['Tarkan Şımarık', 'Simarik'] },
  { cat: 'Şarkı & Müzik', emojis: '🌙💡🌊🎶', answer: 'Mehtaplı Gece', alts: ['Ay Işığı'] },
  { cat: 'Şarkı & Müzik', emojis: '🎸🔥💔😭', answer: 'Aşk Acısı', alts: ['Kalp Kırıklığı'] },
  { cat: 'Şarkı & Müzik', emojis: '🌹🥀🌧️🎵', answer: 'Gül Pembe', alts: ['Gülpembe'] },
  { cat: 'Şarkı & Müzik', emojis: '🌉🌊🇹🇷🎶', answer: 'İstanbul', alts: ['Istanbul'] },

  // Ülke, Şehir & Yemek
  { cat: 'Ülke & Şehir', emojis: '🗼🥐🍷🎨', answer: 'Paris', alts: ['Fransa'] },
  { cat: 'Ülke & Şehir', emojis: '🍕🍝🏛️🛵', answer: 'İtalya', alts: ['Roma'] },
  { cat: 'Ülke & Şehir', emojis: '🍣🗾🌸🚄', answer: 'Japonya', alts: ['Tokyo'] },
  { cat: 'Ülke & Şehir', emojis: '🐪🔺🏜️👑', answer: 'Mısır', alts: ['Kahire'] },
  { cat: 'Ülke & Şehir', emojis: '🎈🪨🌅🇹🇷', answer: 'Kapadokya', alts: ['Nevşehir'] },
  { cat: 'Ülke & Şehir', emojis: '⚽💃🏖️☕', answer: 'Brezilya', alts: ['Rio'] },
  { cat: 'Yemek & Nesne', emojis: '🥯🧀🍅☕', answer: 'Türk Kahvaltısı', alts: ['Kahvaltı'] },
  { cat: 'Yemek & Nesne', emojis: '🔥🥩🌯🧅', answer: 'Döner', alts: ['Dürüm', 'Kebap'] },
  { cat: 'Yemek & Nesne', emojis: '🍯🥜🥧🇹🇷', answer: 'Baklava', alts: ['Fıstıklı Baklava'] },
  { cat: 'Yemek & Nesne', emojis: '📱🔋⚡🔌', answer: 'Şarj Aleti', alts: ['Powerbank', 'Şarj'] },
  { cat: 'Yemek & Nesne', emojis: '☀️🕶️🏖️🍦', answer: 'Yaz Tatili', alts: ['Tatil'] }
];

const ENCOKKIM_BANK = [
  // Günlük & Komik
  { cat: 'Günlük & Komik', text: 'En çok kim bir zombi kıyametinde ilk 5 dakikada elenir?' },
  { cat: 'Günlük & Komik', text: 'En çok kim "5 dakikaya çıkıyorum" deyip 1 saat sonra evden çıkar?' },
  { cat: 'Günlük & Komik', text: 'En çok kim yanlışlıkla patronuna veya hocasına "aşkım" diye mesaj atar?' },
  { cat: 'Günlük & Komik', text: 'En çok kim düğünde halay başı olup mendili kaptırmaz?' },
  { cat: 'Günlük & Komik', text: 'En çok kim navigasyon açıkken bile yolu karıştırıp başka ilçeye gider?' },
  { cat: 'Günlük & Komik', text: 'En çok kim markete sadece ekmek almaya girip 3 poşet abur cuburla çıkar?' },
  { cat: 'Günlük & Komik', text: 'En çok kim telefonu elindeyken "Telefonum nerede?!" diye panik yapar?' },
  { cat: 'Günlük & Komik', text: 'En çok kim korku filminde ekrana bakamayıp yastığın arkasına saklanır?' },
  { cat: 'Günlük & Komik', text: 'En çok kim gece saat 3\'te aniden "hayatımı düzene sokuyorum" diyip ertesi gün öğlen 2\'de uyanır?' },
  { cat: 'Günlük & Komik', text: 'En çok kim restoranda garsona "afiyet olsun" deyip sonra 3 gün bunu düşünür?' },
  { cat: 'Günlük & Komik', text: 'En çok kim ıssız bir adaya düşse 2. gün hindistan ceviziyle konuşmaya başlar?' },
  { cat: 'Günlük & Komik', text: 'En çok kim grupta atılan 4 dakikalık ses kaydını 2x hızda bile dinlemez?' },
  { cat: 'Günlük & Komik', text: 'En çok kim spor salonuna 1 yıllık yazılıp sadece 2 gün gider?' },
  { cat: 'Günlük & Komik', text: 'En çok kim kendi anlattığı fıkraya herkesten önce ve en yüksek sesle güler?' },
  { cat: 'Günlük & Komik', text: 'En çok kim "ben asla uyumam" deyip filmin 10. dakikasında horlamaya başlar?' },

  // Kaos & İtiraf
  { cat: 'Kaos & İtiraf', text: 'En çok kim piyangodan büyük ikramiye kazansa 1 ayda hepsini bitirir?' },
  { cat: 'Kaos & İtiraf', text: 'En çok kim "kimseye söyleme" denen sırrı 12 dakika içinde herkese yayar?' },
  { cat: 'Kaos & İtiraf', text: 'En çok kim bir tartışmada haksız olduğunu anlasa bile sonuna kadar savunur?' },
  { cat: 'Kaos & İtiraf', text: 'En çok kim sosyal medyada sahte hesap açıp dedektiflik yapar?' },
  { cat: 'Kaos & İtiraf', text: 'En çok kim bir gün yanlışlıkla viral olup Türkiye gündemine oturur?' },
  { cat: 'Kaos & İtiraf', text: 'En çok kim "yemin ederim son el" deyip sabah ezanına kadar oyun oynar?' },
  { cat: 'Kaos & İtiraf', text: 'En çok kim polis çevirmesinde masum olduğu halde aşırı şüpheli davranır?' },
  { cat: 'Kaos & İtiraf', text: 'En çok kim bir kafede yan masanın dedikodusunu dinlemek için kulaklığını çıkarır?' },
  { cat: 'Kaos & İtiraf', text: 'En çok kim grup fotoğrafında sadece kendisi güzel çıktı diye diğerlerinin yamuk çıktığı kareyi paylaşır?' },
  { cat: 'Kaos & İtiraf', text: 'En çok kim sinirlenince telefonun kılıfını çıkarıp takmaya başlar?' },
  { cat: 'Kaos & İtiraf', text: 'En çok kim bir ortamda sessizlik olunca ortamı daha da garipleştiren bir şey söyler?' },
  { cat: 'Kaos & İtiraf', text: 'En çok kim gizli bir milyoner çıksa hiç şaşırmayacağınız kişidir?' },

  // Aşk & İlişki
  { cat: 'Aşk & İlişki', text: 'En çok kim eski sevgilisinin profilini gezerken yanlışlıkla 2019\'daki fotoğrafı beğenir?' },
  { cat: 'Aşk & İlişki', text: 'En çok kim ilk buluşmada heyecandan saçma sapan bir hikaye anlatır?' },
  { cat: 'Aşk & İtiraf', text: 'En çok kim "bir daha asla aşık olmam" deyip ertesi hafta gözleri kalp şeklinde gezer?' },
  { cat: 'Aşk & İlişki', text: 'En çok kim flörtüne cevap yazmadan önce 4 arkadaşının onayını alır?' },
  { cat: 'Aşk & İlişki', text: 'En çok kim sevgilisiyle kavga ettikten 5 dakika sonra "acıktım ne yiyelim" diye sorar?' },
  { cat: 'Aşk & İlişki', text: 'En çok kim romantik bir anda ortamın büyüsünü bozacak şakayı yapar?' },
  { cat: 'Aşk & İlişki', text: 'En çok kim yıldönümü veya doğum günü tarihlerini unutma potansiyeline sahiptir?' },
  { cat: 'Aşk & İlişki', text: 'En çok kim arkadaşlarının ilişkilerine 10/10 tavsiye verip kendi ilişkisinde sıfır çeker?' },

  // Okul & İş
  { cat: 'Okul & İş', text: 'En çok kim sunum yaparken slaytı ilk kez o an sahnede görüyormuş gibi okur?' },
  { cat: 'Okul & İş', text: 'En çok kim son gece sabahlayıp tüm dönemin işini tek seferde bitirir?' },
  { cat: 'Okul & İş', text: 'En çok kim online toplantıda mikrofonu açık unutup rezil olur?' },
  { cat: 'Okul & İş', text: 'En çok kim grup ödevinde sadece kapak sayfasının yazı tipini değiştirip "ben yaptım" der?' },
  { cat: 'Okul & İş', text: 'En çok kim "yarın kesin erken kalkıp çalışıyorum" yalanını kendine her gün söyler?' },
  { cat: 'Okul & İş', text: 'En çok kim şirketin veya okulun CEO\'su / müdürü olma ihtimali en yüksek kişidir?' },
  { cat: 'Okul & İş', text: 'En çok kim sınavdan veya toplantıdan çıkıp "çok kötü geçti" dedikten sonra en yüksek puanı alır?' }
];

// ============================================================================
// 2. YARDIMCI FONKSİYONLAR
// ============================================================================
function sanitizeText(str, maxLen = 40) {
  if (typeof str !== 'string') return '';
  return str.replace(/[.#$\/\[\]<>]/g, '').trim().slice(0, maxLen);
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Türkçe karakter toleranslı metin karşılaştırma (Emoji tahminleri ve Blöf eşleşmesi için)
 */
function normalizeTR(str) {
  if (typeof str !== 'string') return '';
  return str
    .toLocaleLowerCase('tr-TR')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isEmojiGuessMatch(guess, item) {
  const ng = normalizeTR(guess);
  if (!ng || ng.length < 2) return false;
  const targets = [item.answer, ...(Array.isArray(item.alts) ? item.alts : [])]
    .map(normalizeTR)
    .filter(Boolean);

  for (const t of targets) {
    if (ng === t) return true;
    // Uzun cevaplarda 1 harflik ufak yazım hatası toleransı (Levenshtein <= 1)
    if (t.length >= 6 && Math.abs(ng.length - t.length) <= 1) {
      if (levenshtein(ng, t) <= 1) return true;
    }
  }
  return false;
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function buildMaskedHint(answer, revealLevel = 0) {
  const chars = [...String(answer)];
  const letterIndices = [];
  chars.forEach((ch, idx) => {
    if (/[a-zA-ZçÇğĞıİöÖşŞüÜ0-9]/.test(ch)) letterIndices.push(idx);
  });

  const revealedSet = new Set();
  if (revealLevel >= 1 && letterIndices.length > 0) {
    // Her kelimenin ilk harfini aç
    let prevIsSpace = true;
    chars.forEach((ch, idx) => {
      if (ch === ' ') {
        prevIsSpace = true;
      } else {
        if (prevIsSpace) revealedSet.add(idx);
        prevIsSpace = false;
      }
    });
  }
  if (revealLevel >= 2 && letterIndices.length > 2) {
    // Yaklaşık %40 harfi deterministik sırayla aç
    letterIndices.forEach((idx, pos) => {
      if (pos % 3 === 0 || pos === letterIndices.length - 1) revealedSet.add(idx);
    });
  }

  return chars.map((ch, idx) => {
    if (ch === ' ') return '   ';
    if (!/[a-zA-ZçÇğĞıİöÖşŞüÜ0-9]/.test(ch)) return ch;
    return revealedSet.has(idx) ? ch.toLocaleUpperCase('tr-TR') : '_';
  }).join(' ');
}

function generateRoomCode(existingRooms) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  let attempts = 0;
  do {
    code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    attempts++;
  } while (existingRooms.has(code) && attempts < 100);
  return code;
}

// ============================================================================
// 3. BELLEK İÇİ ODA YÖNETİMİ
// ============================================================================
const rooms = new Map();
const socketToSession = new Map();
const disconnectTimers = new Map();

function createInitialRoom(roomCode, hostPlayer, selectedGame = 'blof') {
  return {
    code: roomCode,
    status: 'lobby', // 'lobby' | 'playing' | 'ended'
    selectedGame: ['blof', 'emoji', 'encokkim'].includes(selectedGame) ? selectedGame : 'blof',
    hostId: hostPlayer.id,
    createdAt: Date.now(),
    players: [hostPlayer],
    settings: {
      blof: { rounds: 5, writeDuration: 45, voteDuration: 30, category: 'Hepsi' },
      emoji: { rounds: 8, guessDuration: 45, category: 'Hepsi', autoHint: true },
      encokkim: { rounds: 8, voteDuration: 25, category: 'Hepsi', showVoters: true }
    },
    customDecks: {
      blof: null,     // { label, items: [...] }
      emoji: null,    // { label, items: [...] }
      encokkim: null  // { label, items: [...] }
    },
    game: null
  };
}

function buildDeckForGame(room, gameType) {
  if (gameType === 'blof') {
    const custom = room.customDecks.blof;
    if (custom && Array.isArray(custom.items) && custom.items.length > 0) {
      return shuffleArray(custom.items);
    }
    const cat = room.settings.blof.category;
    const filtered = (cat && cat !== 'Hepsi') ? BLOF_BANK.filter(x => x.cat === cat) : BLOF_BANK;
    return shuffleArray(filtered.length ? filtered : BLOF_BANK);
  }
  if (gameType === 'emoji') {
    const custom = room.customDecks.emoji;
    if (custom && Array.isArray(custom.items) && custom.items.length > 0) {
      return shuffleArray(custom.items);
    }
    const cat = room.settings.emoji.category;
    const filtered = (cat && cat !== 'Hepsi') ? EMOJI_BANK.filter(x => x.cat === cat) : EMOJI_BANK;
    return shuffleArray(filtered.length ? filtered : EMOJI_BANK);
  }
  if (gameType === 'encokkim') {
    const custom = room.customDecks.encokkim;
    if (custom && Array.isArray(custom.items) && custom.items.length > 0) {
      return shuffleArray(custom.items);
    }
    const cat = room.settings.encokkim.category;
    const filtered = (cat && cat !== 'Hepsi') ? ENCOKKIM_BANK.filter(x => x.cat === cat) : ENCOKKIM_BANK;
    return shuffleArray(filtered.length ? filtered : ENCOKKIM_BANK);
  }
  return [];
}

function startGameInRoom(room) {
  const gameType = room.selectedGame;
  const deck = buildDeckForGame(room, gameType);
  const scores = {};
  room.players.forEach(p => { scores[p.id] = 0; });

  const requestedRounds = room.settings[gameType]?.rounds || 5;
  const totalRounds = Math.max(1, Math.min(requestedRounds, deck.length));

  room.status = 'playing';
  room.game = {
    type: gameType,
    roundIndex: 0,
    totalRounds,
    deck: deck.slice(0, totalRounds),
    scores,
    phase: 'init',
    phaseStartedAt: Date.now(),
    roundData: null
  };

  initRoundInRoom(room);
}

function initRoundInRoom(room) {
  const g = room.game;
  if (!g) return;
  const item = g.deck[g.roundIndex];
  g.phaseStartedAt = Date.now();

  if (g.type === 'blof') {
    g.phase = 'write';
    g.roundData = {
      item,
      bluffs: {},   // playerId -> text
      options: [],  // built on vote phase: [{ id, text, authorId, isReal }]
      votes: {},    // voterId -> optionId
      roundPoints: {}
    };
  } else if (g.type === 'emoji') {
    g.phase = 'guess';
    g.roundData = {
      item,
      hintLevel: 0,
      solvedOrder: [], // [{ playerId, playerName, points, elapsedSec }]
      recentGuesses: [] // [{ playerName, text, correct, id }]
    };
  } else if (g.type === 'encokkim') {
    g.phase = 'vote';
    g.roundData = {
      item,
      votes: {}, // voterId -> targetPlayerId
      winners: [] // [playerId]
    };
  }
}

function advanceBlofToVote(room) {
  const g = room.game;
  if (!g || g.type !== 'blof' || g.phase !== 'write') return;
  const rd = g.roundData;

  const opts = [];
  const usedNorm = new Set([normalizeTR(rd.item.a)]);

  // Gerçek cevap
  opts.push({
    id: 'opt_real',
    text: rd.item.a,
    authorId: null,
    isReal: true
  });

  // Oyuncu blöfleri
  for (const p of room.players) {
    const raw = rd.bluffs[p.id];
    if (raw && raw.trim()) {
      const norm = normalizeTR(raw);
      if (!usedNorm.has(norm)) {
        usedNorm.add(norm);
        opts.push({
          id: `opt_${p.id}`,
          text: raw.trim(),
          authorId: p.id,
          isReal: false
        });
      }
    }
  }

  // Çok az seçenek varsa (ör. 2 kişilik oda veya boş bırakanlar varsa) 1-2 sistem yemi ekle
  const fallbackFakes = shuffleArray(rd.item.fakes || ['Bilinmiyor', 'Hiçbiri']);
  let fakeIdx = 0;
  while (opts.length < Math.max(3, room.players.length + 1) && fakeIdx < fallbackFakes.length) {
    const fk = fallbackFakes[fakeIdx++];
    if (!usedNorm.has(normalizeTR(fk))) {
      usedNorm.add(normalizeTR(fk));
      opts.push({
        id: `opt_bot_${fakeIdx}`,
        text: fk,
        authorId: 'bot',
        isReal: false
      });
    }
  }

  rd.options = shuffleArray(opts);
  g.phase = 'vote';
  g.phaseStartedAt = Date.now();
}

function advanceBlofToReveal(room) {
  const g = room.game;
  if (!g || g.type !== 'blof' || g.phase !== 'vote') return;
  const rd = g.roundData;

  const roundPoints = {};
  room.players.forEach(p => { roundPoints[p.id] = 0; });

  for (const [voterId, optionId] of Object.entries(rd.votes)) {
    const chosen = rd.options.find(o => o.id === optionId);
    if (!chosen) continue;
    if (chosen.isReal) {
      roundPoints[voterId] = (roundPoints[voterId] || 0) + 200;
      g.scores[voterId] = (g.scores[voterId] || 0) + 200;
    } else if (chosen.authorId && chosen.authorId !== 'bot' && chosen.authorId !== voterId) {
      roundPoints[chosen.authorId] = (roundPoints[chosen.authorId] || 0) + 100;
      g.scores[chosen.authorId] = (g.scores[chosen.authorId] || 0) + 100;
    }
  }

  rd.roundPoints = roundPoints;
  g.phase = 'reveal';
  g.phaseStartedAt = Date.now();
}

function advanceEnCokKimToReveal(room) {
  const g = room.game;
  if (!g || g.type !== 'encokkim' || g.phase !== 'vote') return;
  const rd = g.roundData;

  const counts = {};
  room.players.forEach(p => { counts[p.id] = 0; });
  for (const targetId of Object.values(rd.votes)) {
    if (counts[targetId] !== undefined) counts[targetId]++;
  }

  let maxVotes = 0;
  for (const c of Object.values(counts)) {
    if (c > maxVotes) maxVotes = c;
  }

  const winners = maxVotes > 0
    ? Object.keys(counts).filter(id => counts[id] === maxVotes)
    : [];

  winners.forEach(id => {
    g.scores[id] = (g.scores[id] || 0) + 1;
  });

  rd.winners = winners;
  g.phase = 'reveal';
  g.phaseStartedAt = Date.now();
}

function goToNextRoundOrEnd(room) {
  const g = room.game;
  if (!g) return;
  if (g.roundIndex + 1 >= g.totalRounds) {
    room.status = 'ended';
    g.phase = 'ended';
  } else {
    g.roundIndex++;
    initRoundInRoom(room);
  }
}

/**
 * Her oyuncuya sadece görmeye yetkili olduğu gizlilik filtreli veriyi gönderir.
 */
function buildRoomPayloadForPlayer(room, playerId) {
  let safeGame = null;
  const g = room.game;

  if (g) {
    if (g.type === 'blof') {
      const rd = g.roundData;
      const isReveal = g.phase === 'reveal' || room.status === 'ended';
      safeGame = {
        type: 'blof',
        roundIndex: g.roundIndex,
        totalRounds: g.totalRounds,
        scores: g.scores,
        phase: g.phase,
        phaseStartedAt: g.phaseStartedAt,
        question: rd.item.q,
        category: rd.item.cat,
        submittedPlayerIds: Object.keys(rd.bluffs),
        votedPlayerIds: Object.keys(rd.votes),
        myBluff: rd.bluffs[playerId] || '',
        myVote: rd.votes[playerId] || null,
        options: rd.options.map(o => ({
          id: o.id,
          text: o.text,
          isOwn: o.authorId === playerId,
          // Sadece reveal anında gerçek cevap ve yazarlar açılır
          isReal: isReveal ? o.isReal : undefined,
          authorId: isReveal ? o.authorId : undefined,
          voters: isReveal ? Object.keys(rd.votes).filter(vid => rd.votes[vid] === o.id) : undefined
        })),
        realAnswer: isReveal ? rd.item.a : null,
        roundPoints: isReveal ? rd.roundPoints : null
      };
    } else if (g.type === 'emoji') {
      const rd = g.roundData;
      const isReveal = g.phase === 'reveal' || room.status === 'ended';
      const iSolved = rd.solvedOrder.some(s => s.playerId === playerId);
      safeGame = {
        type: 'emoji',
        roundIndex: g.roundIndex,
        totalRounds: g.totalRounds,
        scores: g.scores,
        phase: g.phase,
        phaseStartedAt: g.phaseStartedAt,
        emojis: rd.item.emojis,
        category: rd.item.cat,
        hintLevel: rd.hintLevel,
        maskedHint: buildMaskedHint(rd.item.answer, rd.hintLevel),
        solvedOrder: rd.solvedOrder,
        recentGuesses: rd.recentGuesses.slice(-8),
        iSolved,
        answer: (isReveal || iSolved) ? rd.item.answer : null
      };
    } else if (g.type === 'encokkim') {
      const rd = g.roundData;
      const isReveal = g.phase === 'reveal' || room.status === 'ended';
      const showVoters = room.settings.encokkim.showVoters;
      safeGame = {
        type: 'encokkim',
        roundIndex: g.roundIndex,
        totalRounds: g.totalRounds,
        scores: g.scores,
        phase: g.phase,
        phaseStartedAt: g.phaseStartedAt,
        prompt: rd.item.text,
        category: rd.item.cat,
        votedPlayerIds: Object.keys(rd.votes),
        myVote: rd.votes[playerId] || null,
        winners: isReveal ? rd.winners : [],
        voteResults: isReveal
          ? room.players.map(p => ({
              playerId: p.id,
              count: Object.values(rd.votes).filter(t => t === p.id).length,
              voters: showVoters ? Object.keys(rd.votes).filter(vid => rd.votes[vid] === p.id) : []
            }))
          : []
      };
    }
  }

  return {
    code: room.code,
    status: room.status,
    selectedGame: room.selectedGame,
    hostId: room.hostId,
    players: room.players.map(p => ({
      id: p.id,
      name: p.name,
      connected: p.connected
    })),
    settings: room.settings,
    deckLabels: {
      blof: room.customDecks.blof?.label || `📚 Kategori: ${room.settings.blof.category}`,
      emoji: room.customDecks.emoji?.label || `📚 Kategori: ${room.settings.emoji.category}`,
      encokkim: room.customDecks.encokkim?.label || `📚 Kategori: ${room.settings.encokkim.category}`
    },
    game: safeGame,
    serverNow: Date.now()
  };
}

function broadcastRoom(roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return;
  for (const player of room.players) {
    if (player.socketId) {
      const targetSocket = io.sockets.sockets.get(player.socketId);
      if (targetSocket) {
        targetSocket.emit('room:state', buildRoomPayloadForPlayer(room, player.id));
      }
    }
  }
}

// Eski boş odaları temizle
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const anyConnected = room.players.some(p => p.connected);
    if (!anyConnected && now - room.createdAt > 1000 * 60 * 30) {
      rooms.delete(code);
    }
  }
}, 1000 * 60 * 15);

// ============================================================================
// 4. HTTP ROTALARI (SAĞLIK + GEMINI AI ÜRETİCİ + STATİK HTML)
// ============================================================================
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    activeRooms: rooms.size,
    aiEnabled: Boolean(GEMINI_API_KEY)
  });
});

/**
 * 3 oyun için de temaya özel Türkçe içerik üreten güvenli Gemini AI ucu.
 */
app.post('/api/ai-generate', async (req, res) => {
  const gameType = req.body?.gameType;
  const theme = typeof req.body?.theme === 'string' ? req.body.theme.trim().slice(0, 50) : '';
  const count = Math.min(12, Math.max(4, parseInt(req.body?.count, 10) || 8));

  if (!['blof', 'emoji', 'encokkim'].includes(gameType) || !theme) {
    return res.status(400).json({ error: 'Geçerli bir oyun türü ve konu girin.' });
  }

  if (!GEMINI_API_KEY) {
    return res.json({
      error: 'NO_API_KEY',
      message: 'Render ortam değişkenlerine GEMINI_API_KEY eklenmemiş.'
    });
  }

  let prompt = '';
  let schema = null;

  if (gameType === 'blof') {
    prompt = `Türkçe "Blöf (Uydurmasyon)" parti oyunu için "${theme}" temasında ${count} adet şaşırtıcı, eğlenceli ve az bilinen gerçek bilgi sorusu üret. Her soru kısa ve net olsun (q), gerçek cevabı kısa 1-4 kelime olsun (a), ayrıca 3 adet inandırıcı sahte yedek cevap (fakes) içersin.`;
    schema = {
      type: 'OBJECT',
      properties: {
        items: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              q: { type: 'STRING' },
              a: { type: 'STRING' },
              fakes: { type: 'ARRAY', items: { type: 'STRING' } }
            },
            required: ['q', 'a', 'fakes']
          }
        }
      },
      required: ['items']
    };
  } else if (gameType === 'emoji') {
    prompt = `Türkçe "Emoji Bilmece" parti oyunu için "${theme}" temasında ${count} adet bilmece üret. Her biri 3-5 anlaşılır emojiden oluşan bir dizi (emojis), net Türkçe cevabı (answer) ve varsa 1-2 alternatif kısa yazılışı (alts) içersin.`;
    schema = {
      type: 'OBJECT',
      properties: {
        items: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              emojis: { type: 'STRING' },
              answer: { type: 'STRING' },
              alts: { type: 'ARRAY', items: { type: 'STRING' } }
            },
            required: ['emojis', 'answer']
          }
        }
      },
      required: ['items']
    };
  } else {
    prompt = `Arkadaş grubuyla oynanan Türkçe "En Çok Kim?" parti oyunu için "${theme}" temasında ${count} adet çok komik, samimi ve eğlenceli soru üret. Her cümle mutlaka "En çok kim ..." diye başlasın.`;
    schema = {
      type: 'OBJECT',
      properties: {
        items: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              text: { type: 'STRING' }
            },
            required: ['text']
          }
        }
      },
      required: ['items']
    };
  }

  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: schema
    }
  };

  const delays = [1000, 2000, 4000];
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        if ((response.status === 429 || response.status >= 500) && attempt < delays.length) {
          await new Promise(r => setTimeout(r, delays[attempt]));
          continue;
        }
        return res.status(502).json({ error: `Gemini API hatası (${response.status})` });
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return res.status(502).json({ error: 'Yapay zekadan boş yanıt döndü.' });

      const parsed = JSON.parse(rawText);
      const rawItems = Array.isArray(parsed?.items) ? parsed.items : [];
      const items = rawItems.map(it => ({ ...it, cat: `🤖 AI: ${theme}` })).filter(it => {
        if (gameType === 'blof') return it.q && it.a;
        if (gameType === 'emoji') return it.emojis && it.answer;
        return it.text;
      });

      if (items.length < 2) {
        return res.status(502).json({ error: 'Yeterli soru üretilemedi.' });
      }

      return res.json({ items, label: `🤖 AI: ${theme}` });
    } catch (err) {
      if (attempt < delays.length) {
        await new Promise(r => setTimeout(r, delays[attempt]));
        continue;
      }
      return res.status(500).json({ error: 'Yapay zeka sunucusuna ulaşılamadı.' });
    }
  }
});

// Ana sayfada parti_paketi.html veya index.html dosyasını sun
app.get('/', (req, res) => {
  const candidates = ['index.html', 'parti_paketi.html'];
  for (const file of candidates) {
    const full = path.join(__dirname, file);
    if (fs.existsSync(full)) return res.sendFile(full);
  }
  return res.status(404).send('index.html veya parti_paketi.html bulunamadı!');
});

// ============================================================================
// 5. SOCKET.IO GERÇEK ZAMANLI OLAYLAR
// ============================================================================
io.on('connection', (socket) => {
  socket.on('room:create', ({ playerName, playerId, selectedGame }, ack) => {
    try {
      const cleanName = sanitizeText(playerName, 20) || 'Kurucu';
      const pid = sanitizeText(playerId, 40) || `p_${socket.id}`;
      const roomCode = generateRoomCode(rooms);

      const hostPlayer = {
        id: pid,
        socketId: socket.id,
        name: cleanName,
        connected: true
      };

      const room = createInitialRoom(roomCode, hostPlayer, selectedGame);
      rooms.set(roomCode, room);
      socketToSession.set(socket.id, { roomCode, playerId: pid });
      socket.join(roomCode);

      if (typeof ack === 'function') ack({ ok: true, roomCode, playerId: pid });
      broadcastRoom(roomCode);
    } catch (e) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Oda kurulamadı.' });
    }
  });

  socket.on('room:join', ({ roomCode, playerName, playerId }, ack) => {
    try {
      const code = sanitizeText(String(roomCode || '').toUpperCase(), 6);
      const room = rooms.get(code);
      if (!room) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Bu oda kodu bulunamadı!' });
        return;
      }

      const cleanName = sanitizeText(playerName, 20) || 'Oyuncu';
      const pid = sanitizeText(playerId, 40) || `p_${socket.id}`;

      const existing = room.players.find(p => p.id === pid);
      if (existing) {
        const timerKey = `${code}:${pid}`;
        if (disconnectTimers.has(timerKey)) {
          clearTimeout(disconnectTimers.get(timerKey));
          disconnectTimers.delete(timerKey);
        }
        existing.socketId = socket.id;
        existing.connected = true;
        if (cleanName) existing.name = cleanName;
      } else {
        room.players.push({
          id: pid,
          socketId: socket.id,
          name: cleanName,
          connected: true
        });
      }

      socketToSession.set(socket.id, { roomCode: code, playerId: pid });
      socket.join(code);

      if (typeof ack === 'function') ack({ ok: true, roomCode: code, playerId: pid });
      broadcastRoom(code);
    } catch (e) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Odaya katılınamadı.' });
    }
  });

  socket.on('lobby:updateName', ({ name }) => {
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    const room = rooms.get(sess.roomCode);
    if (!room) return;
    const clean = sanitizeText(name, 20);
    if (!clean) return;
    const p = room.players.find(x => x.id === sess.playerId);
    if (!p) return;
    p.name = clean;
    broadcastRoom(sess.roomCode);
  });

  socket.on('lobby:selectGame', ({ gameType }) => {
    if (!['blof', 'emoji', 'encokkim'].includes(gameType)) return;
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    const room = rooms.get(sess.roomCode);
    if (!room || room.status !== 'lobby') return;
    room.selectedGame = gameType;
    broadcastRoom(sess.roomCode);
  });

  socket.on('room:updateSettings', ({ settings }) => {
    const sess = socketToSession.get(socket.id);
    if (!sess || !settings) return;
    const room = rooms.get(sess.roomCode);
    if (!room) return;

    if (settings.blof) {
      room.settings.blof = {
        rounds: Math.min(15, Math.max(1, parseInt(settings.blof.rounds, 10) || 5)),
        writeDuration: Math.min(180, Math.max(15, parseInt(settings.blof.writeDuration, 10) || 45)),
        voteDuration: Math.min(120, Math.max(10, parseInt(settings.blof.voteDuration, 10) || 30)),
        category: sanitizeText(settings.blof.category || 'Hepsi', 30) || 'Hepsi'
      };
    }
    if (settings.emoji) {
      room.settings.emoji = {
        rounds: Math.min(20, Math.max(1, parseInt(settings.emoji.rounds, 10) || 8)),
        guessDuration: Math.min(180, Math.max(15, parseInt(settings.emoji.guessDuration, 10) || 45)),
        category: sanitizeText(settings.emoji.category || 'Hepsi', 30) || 'Hepsi',
        autoHint: Boolean(settings.emoji.autoHint)
      };
    }
    if (settings.encokkim) {
      room.settings.encokkim = {
        rounds: Math.min(20, Math.max(1, parseInt(settings.encokkim.rounds, 10) || 8)),
        voteDuration: Math.min(120, Math.max(10, parseInt(settings.encokkim.voteDuration, 10) || 25)),
        category: sanitizeText(settings.encokkim.category || 'Hepsi', 30) || 'Hepsi',
        showVoters: Boolean(settings.encokkim.showVoters)
      };
    }
    broadcastRoom(sess.roomCode);
  });

  socket.on('room:setCustomDeck', ({ gameType, label, items }) => {
    if (!['blof', 'emoji', 'encokkim'].includes(gameType)) return;
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    const room = rooms.get(sess.roomCode);
    if (!room) return;

    if (Array.isArray(items) && items.length > 0) {
      room.customDecks[gameType] = {
        label: sanitizeText(label, 40) || '🤖 AI Paketi',
        items: items.slice(0, 20)
      };
    } else {
      room.customDecks[gameType] = null;
    }
    broadcastRoom(sess.roomCode);
  });

  socket.on('game:start', (_, ack) => {
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    const room = rooms.get(sess.roomCode);
    if (!room) return;

    if (room.players.length < 2) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Online oyuna başlamak için en az 2 oyuncu gerekli!' });
      return;
    }

    startGameInRoom(room);
    if (typeof ack === 'function') ack({ ok: true });
    broadcastRoom(sess.roomCode);
  });

  // --- 🎭 BLÖF OLAYLARI ---
  socket.on('blof:submitBluff', ({ text }, ack) => {
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    const room = rooms.get(sess.roomCode);
    if (!room || room.status !== 'playing' || !room.game || room.game.type !== 'blof' || room.game.phase !== 'write') return;

    const clean = sanitizeText(text, 70);
    if (!clean) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Lütfen bir blöf yaz!' });
      return;
    }

    const rd = room.game.roundData;
    if (normalizeTR(clean) === normalizeTR(rd.item.a)) {
      if (typeof ack === 'function') ack({ ok: false, error: 'OHA! Gerçek cevabı yazdın! Başka bir sahte blöf uydur 😄' });
      return;
    }

    rd.bluffs[sess.playerId] = clean;
    if (typeof ack === 'function') ack({ ok: true });

    // Bağlı herkes blöfünü yazdıysa otomatik oylamaya geç
    const connectedIds = room.players.filter(p => p.connected).map(p => p.id);
    if (connectedIds.every(id => Boolean(rd.bluffs[id]))) {
      advanceBlofToVote(room);
    }
    broadcastRoom(sess.roomCode);
  });

  socket.on('blof:submitVote', ({ optionId }, ack) => {
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    const room = rooms.get(sess.roomCode);
    if (!room || room.status !== 'playing' || !room.game || room.game.type !== 'blof' || room.game.phase !== 'vote') return;

    const rd = room.game.roundData;
    const opt = rd.options.find(o => o.id === optionId);
    if (!opt) return;
    if (opt.authorId === sess.playerId) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Kendi yazdığın blöfe oy veremezsin!' });
      return;
    }

    rd.votes[sess.playerId] = optionId;
    if (typeof ack === 'function') ack({ ok: true });

    const connectedIds = room.players.filter(p => p.connected).map(p => p.id);
    if (connectedIds.every(id => Boolean(rd.votes[id]))) {
      advanceBlofToReveal(room);
    }
    broadcastRoom(sess.roomCode);
  });

  // --- 😜 EMOJİ OLAYLARI ---
  socket.on('emoji:submitGuess', ({ text }, ack) => {
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    const room = rooms.get(sess.roomCode);
    if (!room || room.status !== 'playing' || !room.game || room.game.type !== 'emoji' || room.game.phase !== 'guess') return;

    const rd = room.game.roundData;
    if (rd.solvedOrder.some(s => s.playerId === sess.playerId)) return;

    const clean = sanitizeText(text, 60);
    if (!clean) return;
    const player = room.players.find(p => p.id === sess.playerId);
    const pName = player ? player.name : 'Oyuncu';

    const matched = isEmojiGuessMatch(clean, rd.item);
    if (matched) {
      const rank = rd.solvedOrder.length;
      const pts = rank === 0 ? 200 : rank === 1 ? 150 : rank === 2 ? 120 : 100;
      const elapsedSec = Math.max(1, Math.round((Date.now() - room.game.phaseStartedAt) / 1000));
      rd.solvedOrder.push({ playerId: sess.playerId, playerName: pName, points: pts, elapsedSec });
      room.game.scores[sess.playerId] = (room.game.scores[sess.playerId] || 0) + pts;
      rd.recentGuesses.push({ id: Date.now() + Math.random(), playerName: pName, text: '✅ DOĞRU BİLDİ!', correct: true });

      if (typeof ack === 'function') ack({ ok: true, correct: true, points: pts });

      const connectedIds = room.players.filter(p => p.connected).map(p => p.id);
      if (connectedIds.every(id => rd.solvedOrder.some(s => s.playerId === id))) {
        room.game.phase = 'reveal';
        room.game.phaseStartedAt = Date.now();
      }
    } else {
      rd.recentGuesses.push({ id: Date.now() + Math.random(), playerName: pName, text: clean, correct: false });
      if (typeof ack === 'function') ack({ ok: true, correct: false });
    }
    broadcastRoom(sess.roomCode);
  });

  socket.on('emoji:requestHint', () => {
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    const room = rooms.get(sess.roomCode);
    if (!room || room.status !== 'playing' || !room.game || room.game.type !== 'emoji' || room.game.phase !== 'guess') return;
    if (room.game.roundData.hintLevel < 2) {
      room.game.roundData.hintLevel++;
      broadcastRoom(sess.roomCode);
    }
  });

  // --- 👉 EN ÇOK KİM? OLAYLARI ---
  socket.on('encokkim:submitVote', ({ targetPlayerId }, ack) => {
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    const room = rooms.get(sess.roomCode);
    if (!room || room.status !== 'playing' || !room.game || room.game.type !== 'encokkim' || room.game.phase !== 'vote') return;

    const targetExists = room.players.some(p => p.id === targetPlayerId);
    if (!targetExists) return;

    room.game.roundData.votes[sess.playerId] = targetPlayerId;
    if (typeof ack === 'function') ack({ ok: true });

    const connectedIds = room.players.filter(p => p.connected).map(p => p.id);
    if (connectedIds.every(id => Boolean(room.game.roundData.votes[id]))) {
      advanceEnCokKimToReveal(room);
    }
    broadcastRoom(sess.roomCode);
  });

  // --- GENEL AŞAMA İLERLETME (KURUCU / HOST VEYA OYUNCU KONTROLÜ) ---
  socket.on('game:forceAdvance', () => {
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    const room = rooms.get(sess.roomCode);
    if (!room || room.status !== 'playing' || !room.game) return;

    const g = room.game;
    if (g.type === 'blof') {
      if (g.phase === 'write') advanceBlofToVote(room);
      else if (g.phase === 'vote') advanceBlofToReveal(room);
      else if (g.phase === 'reveal') goToNextRoundOrEnd(room);
    } else if (g.type === 'emoji') {
      if (g.phase === 'guess') {
        g.phase = 'reveal';
        g.phaseStartedAt = Date.now();
      } else if (g.phase === 'reveal') {
        goToNextRoundOrEnd(room);
      }
    } else if (g.type === 'encokkim') {
      if (g.phase === 'vote') advanceEnCokKimToReveal(room);
      else if (g.phase === 'reveal') goToNextRoundOrEnd(room);
    }
    broadcastRoom(sess.roomCode);
  });

  socket.on('game:returnToLobby', () => {
    const sess = socketToSession.get(socket.id);
    if (!sess) return;
    const room = rooms.get(sess.roomCode);
    if (!room) return;
    room.status = 'lobby';
    room.game = null;
    broadcastRoom(sess.roomCode);
  });

  socket.on('room:leave', () => handlePlayerLeave(socket, true));
  socket.on('disconnect', () => handlePlayerLeave(socket, false));
});

function handlePlayerLeave(socket, immediate) {
  const sess = socketToSession.get(socket.id);
  if (!sess) return;
  socketToSession.delete(socket.id);

  const { roomCode, playerId } = sess;
  const room = rooms.get(roomCode);
  if (!room) return;
  const player = room.players.find(p => p.id === playerId);
  if (!player) return;

  socket.leave(roomCode);

  const removeNow = () => {
    const latest = rooms.get(roomCode);
    if (!latest) return;
    latest.players = latest.players.filter(p => p.id !== playerId);
    if (latest.players.length === 0) {
      rooms.delete(roomCode);
      return;
    }
    if (latest.hostId === playerId) {
      latest.hostId = latest.players[0].id;
    }
    broadcastRoom(roomCode);
  };

  if (immediate) {
    removeNow();
  } else {
    player.connected = false;
    player.socketId = null;
    broadcastRoom(roomCode);

    const timerKey = `${roomCode}:${playerId}`;
    if (disconnectTimers.has(timerKey)) clearTimeout(disconnectTimers.get(timerKey));
    const t = setTimeout(() => {
      disconnectTimers.delete(timerKey);
      const latest = rooms.get(roomCode);
      if (!latest) return;
      const lp = latest.players.find(p => p.id === playerId);
      if (lp && !lp.connected) removeNow();
    }, 45000);
    disconnectTimers.set(timerKey, t);
  }
}

server.listen(PORT, () => {
  console.log(`🎉 Parti Paketi (Blöf • Emoji • En Çok Kim?) http://localhost:${PORT} adresinde hazır!`);
  console.log(`🤖 Gemini AI Durumu: ${GEMINI_API_KEY ? 'AKTİF' : 'PASİF (GEMINI_API_KEY eklenmemiş)'}`);
});
