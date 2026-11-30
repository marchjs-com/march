`ChatComposer`, bir sohbet ekranının altındaki mesaj kutusudur. Bir mesajlaşma girişinin ihtiyaç duyduğu her şeyi tek
bir form içinde toplar: menülü bir ekleme düğmesi (fotoğraf, dosya, konum), yazdıkça büyüyen bir metin alanı, emoji
paneli, alanın üstünde yanıt önizlemesi ve sonda tek bir yuvarlak düğme. Alan boşken bu düğme bir **mikrofon**, metin
yazılır yazılmaz bir **gönder oku** olur. Ses kaydı sürerken yanıp sönen bir nokta, işleyen bir sayaç ve canlı bir dalga
biçimi görünür. Kendisi hiçbir şey göndermez: `onSend(text)` ve `onVoice(ms)` işleyicilerini çağırır, ağ işini sen
yaparsın.

## Ne zaman kullanılır

- Genellikle bir **ChatThread**'in altındaki sohbet girişi: **ChatComposer**.
- Bir formdaki düz çok satırlı metin alanı (biyografi, ayarlar sayfasında yorum): **Textarea**; gönder düğmesi, ekleme
  menüsü ya da kayıt içermez.
- Kendi biçimlendirmesi, anması (mention) ya da yüklemesi olan bir yorum kutusu: **Textarea** ve kendi düğmelerinle kur.

## Nasıl çalışır

`ChatComposer` bir kez çalışır ve bir `<form>` döndürür. Metin içeride bir sinyalde durur; onu bağlamazsın. Üç anda tepki verirsin:

- **Gönderme.** Enter (Shift olmadan) ya da gönder düğmesi formu gönderir. Metin kırpılır; boş ya da yalnız boşluktan
  oluşan mesaj ve `disabled` iken her şey yok sayılır. Başarılıysa `onSend(text)` çalışır, alan temizlenir, emoji paneli
  kapanır ve odak alana döner. Shift+Enter satır sonu ekler. IME girişi sürerken (`isComposing`) Enter gönderme sayılmaz.
- **Ses.** Yuvarlak düğme yalnızca `onVoice` verilmişse **ve** alan boşsa mikrofondur; aksi halde gönder okudur, yani
  `onVoice` yoksa kayıt hiç olmaz. Mikrofona basınca kayıt başlar: sayaç ilerler, yanıp sönen nokta ile canlı dalga
  görünür, alan ve ekleme düğmesinin yerini bir çöp kutusu düğmesi ("Cancel recording") alır ve yuvarlak düğme artık ses
  mesajını gönderir. Gönderince `onVoice(ms)` milisaniye cinsinden süreyle çağrılır; 300 ms ve altındaki kayıtlar atılır.
  Esc ya da çöp kutusu kaydı iptal eder. Bileşen mikrofona **dokunmaz**: sesi yakalamak (MediaRecorder) senin işin;
  kendi durumundan ya da kendi düğmenden başlatırsın.
- **Yazma.** `onTyping`, kişi yazarken en fazla saniyede bir çağrılır; "yazıyor…" bilgisini yaymak için kullanılır.

Diğer parçalar: **emoji** düğmesi bir ReactionPicker ızgarasını açıp kapatır; seçilen emoji imlecin olduğu yere
eklenir (seçili metnin yerine geçer). Esc paneli kapatır. `replyTo` `{ name, text }` olduğunda alanın üstünde **yanıt
önizlemesi** çıkar (tek satırlık metin ve "Replying to {name}" satırıyla bir ReplyQuote); `onCancelReply` verirsen
kapatma işareti görünür. Yanıt görününce odak alana geçer. **Ekleme** menüsü `attachments`'tan kurulan bir Menu'dür ve
yalnız liste boş değilse çizilir.

Değişebilen her şey sinyal ya da erişimci alır (`replyTo`, `disabled`, `placeholder`, `labels`, `emoji`, `motion`).
Düğme rengi kipi izler: gönderirken `sendColor` (varsayılan mavi, Aktivite), mikrofonken `micColor` (varsayılan turuncu,
Heyecan).

## Prop'lar

- `onSend` — zorunlu. Kırpılmış mesaj metniyle çağrılır.
- `onVoice` — mikrofonu açar; ses mesajı gönderilince kayıt süresiyle (ms) çağrılır.
- `attachments` — ekleme Menu'sünün öğeleri (`MenuItem[]`: label, icon, `onSelect`…). Boş ya da yok: ekleme düğmesi yok.
- `emoji` — `false` emoji düğmesini gizler. Varsayılan `true`.
- `replyTo` — yanıtlanan mesajın `{ name, text }` değeri ya da `null`. Yanıt önizlemesini gösterir.
- `onCancelReply` — yanıt önizlemesi kapatılınca çağrılır; kapatma işaretini de görünür kılar. Genelde içinde
  `$replyTo`'yu `null` yaparsın.
- `onTyping` — yazarken, saniyede bir kez ile sınırlı çağrılır.
- `placeholder` — alanın yer tutucusu; varsayılan "Message" (çevrilir).
- `disabled` — alan ve düğmeler çalışmaz; hiçbir şey gönderilemez.
- `labels` — kendi metinlerin, hepsi isteğe bağlı: `message`, `emoji`, `attach`, `send`, `record`, `sendVoice`,
  `cancelRecording`, `cancelReply`, `recording` ve yanıt satırı için `replyingTo: (name) => string`. Bunlar erişilebilir
  adlardır; çeviri ya da yeniden ifade için kullan.
- `attachIcon`, `emojiIcon`, `sendIcon`, `micIcon` — ikonları değiştirir (`march/icons` ikonu, emoji / kısa metin ya da
  düğüm). Varsayılanlar: artı, gülen yüz, ok, mikrofon.
- `sendColor`, `micColor` — yuvarlak düğmenin iki kipteki renk token'ları.
- `wave` / `recordingDot` — `false` kayıt sırasındaki canlı dalga biçimini / yanıp sönen noktayı kaldırır.
- `motion` — `false` düğme dönüşümünü, yanıtın kayarak gelişini, dalga animasyonunu ve nokta atımını kaldırır.
- `class` — forma eklenen sınıflar.

## Örnek

```tsx
import { ChatComposer, ChatThread } from "march/ui";
import { image, file } from "march/icons";

export function Conversation() {
  let $messages: ChatMessage[] = [];
  let $replyTo: { name: string; text: string } | null = null;

  const send = (text: string) => {
    $messages = [...$messages, { id: crypto.randomUUID(), text, mine: true, time: Date.now(), status: "sending" }];
    api.post("/messages", { text, replyTo: $replyTo });
    $replyTo = null; // clear the reply once it is sent
  };

  return (
    <>
      <ChatThread messages={$messages} onReply={(m) => ($replyTo = { name: m.senderName ?? "Sen", text: m.text ?? "" })} />
      <ChatComposer
        onSend={send}
        onVoice={(ms) => uploadVoice(ms)} // you record the audio; this only reports the length
        attachments={[
          { label: "Fotoğraf", icon: image, onSelect: pickPhoto },
          { label: "Dosya", icon: file, onSelect: pickFile },
        ]}
        replyTo={$replyTo}
        onCancelReply={() => ($replyTo = null)}
        onTyping={() => socket.emit("typing")}
      />
    </>
  );
}
```

## Erişilebilirlik ve klavye

Alan etiketli bir `<textarea>`'dır (`labels.message`, varsayılan "Message"). Enter gönderir, Shift+Enter yeni satır
açar, Esc emoji panelini kapatır ya da kaydı iptal eder. Yalnız ikonlu her düğme (ekle, emoji, gönder / mikrofon,
iptal) duruma göre değişen erişilebilir adı olan bir IconButton'dır: "Send", "Record voice message", "Send voice
message". Emoji düğmesinde `aria-expanded` vardır. Kayıt bloğu `role="status"` taşır ve yalnız ekran okuyucuya görünen
"Recording" metnini içerir; canlı dalga biçimi süstür.

## Sık yapılan hatalar

- `onVoice` verip bileşenin kayıt yapmasını beklemek: yalnız süreyi ölçer. Kaydediciyi mikrofona basıldığında kendi
  durumunla başlat, `onVoice` içinde yükle.
- Gönderdikten sonra `replyTo`'yu temizlememek: önizleme kalır. Gönderme işleyicinde ve `onCancelReply` içinde `null` yap.
- `onSend`'e olay bekleyen bir işleyici vermek: o metin dizgisini alır.
- Alan boşken gönder düğmesi beklemek: o durumda yuvarlak düğme mikrofondur; gönder oku yalnız metin varken (ya da
  `onVoice` yokken) çıkar.
