`ChatBubble`, bir konuşmanın tek bir mesajını mesajlaşma uygulamalarındaki gibi çizer: kendi mesajların bitiş tarafında,
vurgu renginde; karşı tarafınkiler başlangıç tarafında, kart renginde. Metnin çevresinde bir sohbet mesajının ihtiyaç
duyduğu her şeyi taşır: grup sohbetlerinde gönderenin adı, yanıtlanan mesajın alıntısı, saat, iletim tikleri
(gönderiliyor, gönderildi, iletildi, okundu, yeniden deneme bağlantısıyla gönderilemedi), "düzenlendi" notu ve tepki
çipleri. İnsanların beklediği iki hareketi de sunar: üzerine gelince ya da odakta Tepki ve Yanıtla düğmeleri görünür,
balonu yana sürüklemek ona yanıt verir. Her mesaj için bir ChatBubble çizersin; liste, kaydırma ve gruplama senindir
(ya da ChatThread'in).

## Ne zaman kullanılır

- Kendi kurduğun bir listede tek bir sohbet ya da özel mesaj: **ChatBubble**.
- Gruplaması, gün ayraçları ve "yazıyor" satırı hazır bütün bir konuşma: ChatBubble'ları çizen **ChatThread**.
- Mesajın yazıldığı alan: **ChatComposer**.
- Bir gönderinin altındaki yorumlar (sağ/sol değil, iç içe): **Avatar** ve metinden oluşan bir yorum listesi; balon
  sohbet içindir.
- Yalnızca alıntı kısmı (yazma alanının üstünde, bir bildirimde): **ReplyQuote**.

## Nasıl çalışır

`ChatBubble` bir kez çalışır ve bir `<div class="m-msg">` satırı döndürür. Her değer prop'u düz bir değer ya da
erişimci / sinyal alır ve yalnızca kendi parçası güncellenir: `status` değişince tikler, `reactions` değişince çipler
ve böyle devam eder.

- **Benim ya da onların.** `mine` balonu bitiş tarafına koyar (`m-msg-mine`, satır ters çevrilir) ve vurgu rengi
  geçişini verir (`m:color` başka renk vermedikçe marka mavisi); karşı tarafın balonu ince çerçeveli yüzey rengindedir.
- **Diziler.** `position`, balonun aynı kişinin ardışık mesajları içindeki yerini söyler: `"first"`, `"middle"`,
  `"last"` ya da `"single"` (varsayılan). İç köşeler daralır, küçük kuyruk köşesi yalnızca sondaki (ya da tek) balonda
  kalır. Bunu kendi listenden hesaplarsın (önceki / sonraki mesajla aynı gönderen mi).
- **Büyük emoji.** Yalnızca bir ile üç emojiden oluşan, alıntısız bir metin balonsuz ve büyük çizilir.
- **Saat.** `time` bir `Date`, ISO metni ya da zaman damgasıdır; etkin dilin kısa saat biçimiyle (ya da
  `formatTime(date)` ile) bir `<time datetime>` içine yazılır. Geçerli tarih olmayan bir değer olduğu gibi gösterilir.
- **Tikler** yalnızca `status` verilmiş kendi mesajlarında görünür: saat (gönderiliyor), tek tik (gönderildi), çift tik
  (iletildi), renkli çift tik (okundu), tehlike renginde uyarı işareti (gönderilemedi). `status="failed"` ve `onRetry`
  verilince balonun altında "Gönderilemedi · Tekrar dene" bağlantısı çıkar.
- **Gönderen**, `sender` verildiği sürece senin olmayan her balonda gösterilir; rengi `senderColor` ile seçilir (0–3:
  turuncu, mavi, yeşil, mor). Onu yalnızca bir dizinin ilk balonuna ver.
- **Sürükleyerek yanıtlama** (`onReply` verilmiş ve `swipe` `false` değilse): balonun yaslandığı kenardan uzağa doğru
  yatay bir sürükleme onu en çok 72 px kaydırır ve bir ok belirir; 52 px'i geçince "kurulur", bırakınca `onReply`
  çağrılır. Balon hareket motoruyla yaylanarak geri döner. Bir düğme ya da bağlantı üstünde başlayan sürüklemeler
  yok sayılır.

## Prop'lar

- `text` — mesaj metni (satır sonları korunur).
- `mine` — kendi mesajın için `true`.
- `position` — `"single"` (varsayılan), `"first"`, `"middle"`, `"last"`.
- `time` — gönderilme zamanı; `formatTime` — kendi saat metnin için `(date) => string`.
- `status` — `"sending"`, `"sent"`, `"delivered"`, `"read"` ya da `"failed"`; yalnızca `mine` iken çizilir.
- `ticks` — `true` (varsayılan), `false` ya da kendi işaretin için `(status) => node`.
- `sender` / `senderColor` — grup sohbetinde metnin üstündeki ad ve renk sırası (varsayılan `0`).
- `reply` — alıntılanan mesajın `{ name, text }` bilgisi; bir ReplyQuote olarak çizilir (kendi balonunda `inverse`
  görünümüyle).
- `reactions` — `{ emoji, count, mine? }[]`; balonun altında küçük hap Button'lar olarak çizilir, sayı 2'den itibaren
  görünür.
- `edited` — saatin yanına "düzenlendi" ekler.
- `labels` — `sending`, `sent`, `delivered`, `read`, `failed`, `edited`, `retry`, `react`, `reply` anahtarlarından
  istediklerin için kendi sözlerin.
- `replyHint` — sürüklerken görünen ok: `true` (varsayılan), `false` ya da kendi düğümün.
- `swipe` — `false` sürükleyerek yanıtlamayı kapatır, yalnızca Yanıtla düğmesi kalır.
- `tools` — `false` Tepki / Yanıtla düğmelerini gizler. `reactIcon` / `replyIcon` ikonlarını değiştirir.
- `children` — metnin üstünde ek içerik: fotoğraf, sesli not, bağlantı önizlemesi.
- `class` — satıra eklenen sınıflar.

## Olaylar

- `onReact(emoji)` — bir tepki çipine basıldı; kullanıcının tepkisini verinde aç / kapat.
- `onReactMenu(anchor)` — Tepki düğmesini gösterir; yanına bir ReactionPicker açabilmen için düğme elementiyle
  çağrılır.
- `onReply()` — Yanıtla düğmesini gösterir ve sürükleyerek yanıtlamayı açar.
- `onRetry()` — gönderilemeyen mesajın yeniden deneme bağlantısına basıldı.

## Örnek

```tsx
import { ChatBubble } from "march/ui";
import { For } from "march";

interface Msg { id: string; from: string; text: string; at: number; status?: "sent" | "read" | "failed";
  reactions: { emoji: string; count: number; mine?: boolean }[] }

function Conversation(props: { me: string; send: (m: Msg) => void; react: (m: Msg, e: string) => void }) {
  let $messages: Msg[] = [];
  let $replyTo = null as Msg | null;
  // place in a run: compare with the neighbours
  const position = (i: number) => {
    const same = (j: number) => $messages[j]?.from === $messages[i]!.from;
    return same(i - 1) ? (same(i + 1) ? "middle" : "last") : same(i + 1) ? "first" : "single";
  };
  return <div class="conversation">
    <For each={$messages} key="id">{(m, i) =>
      <ChatBubble mine={m().from === props.me} text={m().text} time={m().at} status={m().status}
        position={position(i())} reactions={m().reactions}
        onReact={(emoji) => props.react(m(), emoji)}
        onReply={() => { $replyTo = m(); }}
        onRetry={() => props.send(m())} />}
    </For>
  </div>;
}
```

## Erişilebilirlik ve klavye

Metin, saat ve tikler sırayla okunur; her tik "Gönderildi", "İletildi", "Okundu", "Gönderilemedi" (ya da senin
`labels`'ın) adlı bir resimdir. Tepki çipleri `aria-pressed` taşıyan (`mine` ise basılı) ve "❤️ 2" gibi adlandırılmış
düğmelerdir. Tepki ve Yanıtla düğmeleri gerçek IconButton'lardır; üzerine gelince ve satırdaki herhangi bir şey klavye
odağı alınca görünürler, bu yüzden yanıt vermenin tek yolu sürüklemek değildir. Tab; çiplere, yeniden deneme
bağlantısına ve araç düğmelerine ulaşır.

## Sık yapılan hatalar

- Bir dizinin her mesajına `sender` vermek: ad her balonda tekrarlanır. Yalnızca ilkine ver.
- `mine` olmayan mesajlarda tik beklemek: başkasının mesajının durumu gösterilmez.
- `onReactMenu` verip hiçbir şey açmamak: düğme görünür ama bir şey yapmaz. Bir ReactionPicker aç (örneğin aldığın
  elemente bağlı bir Popover içinde).
- `reactions` dizisini yerinde değiştirmek: çiplerin güncellenmesi için diziyi (ya da mesaj nesnesini) yenisiyle
  değiştir.
