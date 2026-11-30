`ChatThread`, bir konuşmanın kayan mesaj listesidir. Mesajlardan oluşan bir dizi verirsin (en eskisi önce); sohbete özgü
işi o yapar: aynı göndericinin ardışık mesajlarını tek kuyruklu diziler halinde gruplar, "Bugün" / "Dün" / tarih
ayraçları ekler, altta kimin yazdığını gösterir, mesajlara tepki verilmesini sağlar, görünümü en yeni mesaja yapışık
tutar ve yeni mesajları hareketle getirir. Her mesajı bir **ChatBubble** çizer; sen yalnız veriyi tarif edersin.

## Ne zaman kullanılır

- Bir sohbetin ya da destek konuşmasının mesaj geçmişi: **ChatThread**, altında bir **ChatComposer** ile.
- Liste dışında tek bir baloncuk (önizleme, bildirim): **ChatBubble**.
- Konuşma listesi (son mesaj ve okunmamış sayısı olan gelen kutusu): **ListRow** listesi; ChatThread değil.
- Konulu ve oylamalı yorum bölümü: kendi satırlarınla kurulmuş bir akış; ChatThread doğrusal ve baloncuk biçimlidir.

## Nasıl çalışır

`ChatThread` bir kez çalışır ve kayan bir `<div role="log">` döndürür. `messages` erişimci ya da sinyal olabilir; her
değişiklik girdileri yeniden hesaplar ve yalnız değişen satırları günceller. Satırlar `message.id` ile anahtarlanır;
bir düzenleme ya da yeni tepki tüm listeyi değil tek baloncuğu günceller. **Id'ler benzersiz ve kararlı olmalıdır.**

Bir mesaj şudur: `{ id, text?, mine?, time, status?, senderId?, senderName?, senderAvatar?, reply?, reactions?,
edited?, image? }`. `mine` baloncuğu senin tarafına koyar. `status` `"sending" | "sent" | "delivered" | "read" |
"failed"` olur. `time` bir Date, ISO metni ya da zaman damgasıdır.

- **Diziler.** Komşu mesajlar aynı gönderenden gelirse (tüm `mine` mesajlar tek gönderendir; aksi halde `senderId`,
  yoksa `senderName`), aynı takvim gününde ve aralarında `runMinutes`'ten (varsayılan 5) az süre varsa bir dizi
  oluşturur. Dizi içinde baloncuklar sıkı dizilir ve yalnız sonuncunun kuyruğu vardır.
- **Grup sohbeti.** `group` ile başkalarının mesajlarında dizinin ilk mesajında gönderen adı (göndericiye göre
  seçilen, dört HADİ renginden biri) ve son mesajında avatar görünür.
- **Gün ayraçları.** Tarih değiştiğinde `dayLabel(date)` ile bir ayraç eklenir: "Today", "Yesterday" ya da orta
  uzunlukta tarih. `days={false}` kaldırır; `days={(date) => …}` kendi içeriğini çizer. Bir kez okunur.
- **Tepkiler.** `onReact(message, emoji)` tepki çiplerini tıklanır yapar ve baloncuğun aracından mesajın altında açılan
  bir tepki seçici ekler; seçince `onReact` çağrılır ve seçici kapanır (Esc ya da başka yere tıklamak da kapatır).
  `onReact` yoksa çipler salt okunurdur. Tepkiyi açıp kapamanın ne demek olduğuna sen karar verirsin: kendi tepkini
  ekle ya da çıkar ve `reactions` için yeni bir dizi ver.
- **Yanıt ve yeniden deneme.** `onReply(message)` her baloncukta Yanıtla eylemini gösterir; `onRetry(message)`
  `status`'ü `"failed"` olan mesajlarda Yeniden dene'yi gösterir.
- **Kaydırma.** İlk çizim doğrudan en alta gider. Okuyucu en altta olduğu sürece (80 px pay bırakarak) yeni mesajlar ve yazma
  değişiklikleri görünümü orada tutar. Yukarı kaydırılmışken yeni mesajlar zorla gösterilmez; sonda "N new" düğmesi
  (`jump`) yüzer ve kişiyi aşağı götürür. Senin gönderdiğin (`mine`) mesaj her zaman en alta kaydırır. Okuyucu sona
  dönünce sayaç sıfırlanır.
- **Hareket.** İlk çizimden sonra yeni mesajlar hareketle gelir: seninkiler yaylı bir hareketle yazı alanından
  yükselir, karşıdakiler kendi yanlarından kayar (sağdan sola dillerde ayna). `motion={false}` kaydırmayı da anlık yapar.
- **Yazıyor.** `typing` bir ad listesidir; sondaki TypingIndicator onları gösterir.

Kök `height: 100%` ve kendi taşmasıyla gelir; üst öğeye belirli bir yükseklik ver (`min-height: 0` olan bir flex
sütunu iyi çalışır), liste onun içinde kayar.

## Prop'lar

- `messages` — mesajlar, en eskisi önce. Erişimci ya da sinyal.
- `typing` — şu an yazanların adları (`["Ayşe"]`). Boşsa gösterge gizlenir.
- `group` — grup sohbeti kipi (gönderen adları ve avatarlar).
- `onReact` — `(message, emoji) => void`; tepkileri açar.
- `onReply` — `(message) => void`; Yanıtla eylemini gösterir.
- `onRetry` — `(message) => void`; gönderilemeyen mesajlarda Yeniden dene'yi gösterir.
- `runMinutes` — dizi içindeki en büyük boşluk; varsayılan 5.
- `label` — günlüğün erişilebilir adı; varsayılan "Messages" (çevrilir).
- `days` — `true` (varsayılan), `false` ya da `(date: Date) => içerik`.
- `jump` — "N new" düğmesi: `true` (varsayılan), `false` ya da `(count) => içerik`.
- `jumpColor` — o düğmenin renk token'ı; varsayılan mavi (Aktivite).
- `motion` — `false`: giriş animasyonu yok, kaydırma anlık.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { ChatThread, ChatComposer } from "march/ui";

export function SupportChat() {
  let $messages: ChatMessage[] = [
    { id: "1", text: "Merhaba, siparişim gecikti.", mine: true, time: Date.now() - 3_600_000, status: "read" },
    { id: "2", text: "Hemen bakıyorum.", senderName: "Deniz", time: Date.now() - 3_000_000 },
  ];
  let $typing: string[] = ["Deniz"];

  // Toggle my reaction by returning a new reactions array for that message
  const react = (m: ChatMessage, emoji: string) => {
    $messages = $messages.map((x) => (x.id === m.id ? { ...x, reactions: toggleReaction(x.reactions ?? [], emoji) } : x));
  };

  return (
    <div style="display:flex; flex-direction:column; height:100dvh">
      <ChatThread messages={$messages} typing={$typing} onReact={react} onRetry={(m) => resend(m)} />
      <ChatComposer onSend={(text) => $messages = [...$messages, { id: crypto.randomUUID(), text, mine: true, time: Date.now() }]} />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

Liste `role="log"` ve `tabindex="0"` taşır; odaklanılıp ok ve sayfa tuşlarıyla kaydırılabilir, ekran okuyucular eklenen
mesajları duyurur. `label` ona ad verir. Gün ayraçlarında `role="separator"` vardır. Tepki seçici açılınca odak içine
geçer; Esc kapatır. "N new" düğmesi metinli gerçek bir Button'dır.

## Sık yapılan hatalar

- Kararlı olmayan id'ler (her çizimde `id: Math.random()`): her güncelleme tüm satırları yeniden kurar ve animasyonları
  yeniden oynatır. Sunucu id'sini kullan ya da bir kez üret.
- En yeni önce sıralama: liste en eskisi önce olmalı.
- Mesajı yerinde değiştirmek (`m.reactions.push(…)`): satır değişikliği görsün diye yeni bir mesaj nesnesi oluştur.
- Listeyi yüksekliği otomatik bir üst öğeye koymak: hiçbir şey kaymaz ve "alta yapış"ın yapacağı iş kalmaz. Yükseklik ver.
- `days`, `jump` ya da `runMinutes`'i sonradan değiştirmek: bunlar bir kez okunur.
