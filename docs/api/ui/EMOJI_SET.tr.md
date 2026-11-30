`EMOJI_SET`, bir **ReactionPicker**'ın ızgara olduğunda (`layout="grid"`) varsayılan olarak gösterdiği 36 emojinin
listesidir: ChatComposer'ın emoji düğmesinden açılan küçük emoji klavyesi. Bir sohbetin gündelik ihtiyacını karşılar
(yüzler, eller, beş renkte kalp, kutlama, yemek, spor, müzik, doğa); tüm Unicode emoji kataloğunun yükünü taşımadığı
için panel hemen açılır ve telefon ekranında birkaç satıra sığar.

## Tür ve değer

`readonly string[]` — çizildikleri sırayla 36 emoji metni: önce yüzler (😀 😂 🥰 😍 🤩 😎 🤔 😴 😮 😢 😡 🥳), sonra eller
(👍 👏 🙏 💪 🤝 👋), kalpler (❤️ 🧡 💙 💚 💜), nesneler ve etkinlikler (🔥 ✨ 🎉 ☕ 🍕 ⚽ 🚴 🏃 📸 🎶 📚 🌊 🌲). Bazı girdiler
birden çok kod noktasından oluşur; metinleri bütün olarak karşılaştır.

## Kim kullanır

- `layout="grid"` ile ve `emojis` prop'u verilmeden kullanılan `ReactionPicker`.
- Tam olarak o ızgara olan `ChatComposer` emoji paneli: seçilen emoji imlecin olduğu yere eklenir.

Bir mesajın altındaki kısa tepki satırı için seçici bunun yerine **QUICK_REACTIONS**'ı kullanır.

## Örnek

```tsx
import { ReactionPicker, EMOJI_SET } from "march/ui";

// a panel without the food and sport entries, for a work chat
const WORK_SET = EMOJI_SET.filter((e) => !["🍕", "⚽", "🚴", "🏃"].includes(e));

function EmojiPanel(props: { insert: (emoji: string) => void }) {
  return <ReactionPicker layout="grid" emojis={WORK_SET} label="Emoji" onPick={props.insert} />;
}
```

## Sık yapılan hatalar

- Arama ve ten rengi seçenekli tam bir emoji klavyesi beklemek: bu sabit, kısa bir kümedir. Daha fazlası için kendi
  listeni ver (uzun olabilir; ızgara yaklaşık beş satırdan sonra kayar).
- Tüm panelleri değiştirmek için diziyi değiştirmek: dizi paylaşılır ve türü `readonly`'dir; farklı küme isteyen
  seçicilere `emojis` ver.
