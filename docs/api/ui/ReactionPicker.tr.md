`ReactionPicker` kullanıcının bir emoji seçmesini sağlar: ya bir mesajın altında açılan küçük bir hızlı tepki hapı
(❤️ 😂 😮 😢 🙏 👍), ya da bir mesaj alanının emoji paneli görevini gören bir emoji ızgarası. Emojileri düğme olarak
çizer, kullanıcının zaten seçtiğini işaretler, odağı ok tuşlarıyla taşır ve seçimi `onPick` ile sana bildirir. Açmak,
kapatmak ve tepkiyi saklamak senin kodunda kalır; böylece aynı seçici sohbette, gönderinin altında, bir fotoğrafta ya da
yazma alanında çalışır.

## Ne zaman kullanılır

- Bir mesaja ya da gönderiye tek emojiyle tepki vermek: **ReactionPicker** (satır düzeni).
- Metne emoji eklemek için emoji klavyesi: `layout="grid"` ile **ReactionPicker** (ChatComposer tam olarak bunu
  kullanır).
- Sayılı tek bir kalp düğmesi: **LikeButton**.
- Bir ayar için emoji değil ikon seçmek: **IconPicker**.
- Tepkileri hazır bağlanmış tam bir sohbet: **ChatThread** bir mesajın altında senin için ReactionPicker açar.

## Nasıl çalışır

`ReactionPicker` bir kez çalışır ve `<div class="m-react" role="toolbar">` döndürür. İçindeki düğmeler tek bir reaktif
bloktur: `emojis` ya da `layout` değişince düğmeler yeniden çizilir. Yeni bir `selected` düğmeleri (ve odağı) korur,
yalnız basılı durumlarını günceller.

- Liste `emojis`'tir; verilmezse satırda **QUICK_REACTIONS** (6), ızgarada **EMOJI_SET** (36).
- `selected`'a eşit emoji `is-on` (yumuşak bir vurgu dairesi) ve `aria-pressed="true"` alır; diğerleri
  `aria-pressed="false"`.
- Satırda `onMore` sona yuvarlak bir "+" IconButton ekler (ızgarada eklemez).
- Bir emojiye basmak `onPick(emoji)`'yi çağırır. Seçici kendini kapatmaz ya da gizlemez; onu `onPick` içinde sen
  kaldırırsın (ya da bırakırsın).
- Belirirken hareket motoruyla açılır: hap yay etkisiyle %94'ten büyür, ilk 12 emoji sırayla yükselir. Bu yalnızca
  element oluşturulduktan hemen sonra belgedeyse çalışır; `pop={false}` kapatır, azaltılmış hareket tercihine motor
  uyar.
- Izgara, 40 px'lik hücrelerden oluşan bir CSS ızgarasıdır ve yaklaşık beş satırdan sonra kayar (en çok 13 rem
  yükseklik); sütun sayısı genişliğe göre belirlenir.
- Seçili dairenin ve odak halkasının rengi marka mavisidir ya da `m:color` ile verilen renktir.

## Prop'lar

- `onPick` (zorunlu) — `(emoji) => void`; basılan emojiyle çağrılır.
- `emojis` — sunulan emojiler; düz dizi ya da erişimci. Varsayılan yukarıdaki gibidir.
- `selected` — kullanıcının şu anki tepkisi (basılı görünür). Yoksa `null` / `undefined`.
- `layout` — `"row"` (varsayılan, bir hap) ya da `"grid"` (bir panel).
- `onMore` — `() => void`; satırın sonuna "+" koyar (oradan daha büyük bir panel aç).
- `pop` — `false` açılma animasyonunu kapatır. Reaktif değildir.
- `label` — araç çubuğunun erişilebilir adı. Varsayılan "Tepkiler".
- `emojiLabel` — `(emoji) => string`, her emoji düğmesinin erişilebilir adı. Varsayılan: emojinin kendisi; ekran
  okuyucu onu Unicode adıyla okur.
- `moreLabel` — "+" düğmesinin erişilebilir adı. Varsayılan "Daha fazla emoji".
- `moreIcon` — "+" düğmesi için kendi ikonun ya da düğümün.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { ReactionPicker, Popover, IconButton } from "march/ui";
import { smile } from "march/icons";

const NAMES: Record<string, string> = { "❤️": "Love", "😂": "Funny", "😮": "Wow", "😢": "Sad", "🙏": "Thanks", "👍": "Like" };

function ReactControl(props: { mine: () => string | null; react: (emoji: string | null) => void }) {
  return <Popover placement="top" trigger={<IconButton icon={smile} label="React" />}>
    {(close) => <ReactionPicker selected={props.mine} emojiLabel={(e) => NAMES[e] ?? e}
      onPick={(emoji) => {
        // pressing your current reaction again removes it
        props.react(emoji === props.mine() ? null : emoji);
        close(true); // close the panel, focus back on the React button
      }} />}
  </Popover>;
}
```

## Erişilebilirlik ve klavye

Seçici tek bir Tab durağı olan (gezici odak) bir `toolbar`'dır: Tab seçili emojiye (ya da ilkine) girer, sonraki Tab
seçiciden çıkar. Satırda Sol / Sağ emojiler ve "+" arasında gezer (sağdan sola sayfalarda aynalanır, uçlarda başa
döner), Home / End ilkine / sonuncusuna atlar. Izgarada ok tuşları sütun ve satır boyunca gezer, Home / End satırın
başına / sonuna gider, Page Up / Page Down on satır taşır; kenarlarda durur. Enter ve Boşluk odaktaki emojiye basar.
Her emoji `aria-pressed` taşıyan yerel bir düğmedir; emoji karakterinin kendisi `aria-hidden`'dır, ad `emojiLabel`'dan
(ya da emojiden) gelir.

## Sık yapılan hatalar

- Seçimden sonra seçicinin kapanmasını beklemek: Popover'ını `onPick` içinde kapat (ya da seçiciyi kaldır).
- Hiçbir şey değişmemişken her okumada yeni bir `emojis` dizisi vermek (`emojis={() => [...list]}`): her yeni dizi
  tüm düğmeleri yeniden çizer ve odaktaki düğme odağını kaybeder. Dizini sabit tut.
- `layout="grid"` ile `onMore` kullanmak: "+" yalnızca satırda çizilir.
- Yerelleştirilmiş bir uygulamada `emojiLabel`'ı unutmak: bazı sistemlerde ekran okuyucu emojinin İngilizce Unicode
  adını okur; kullanıcının dilinde adlar ver.
