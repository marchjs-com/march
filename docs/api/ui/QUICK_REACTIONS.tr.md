`QUICK_REACTIONS`, bir **ReactionPicker**'ın satır düzeninde varsayılan olarak sunduğu altı emojinin listesidir: ❤️ 😂 😮
😢 🙏 👍. Bunlar bir sohbet mesajının ya da gönderinin altında en çok kullanılan tepkilerdir; böylece seçici, mesaj
balonunun üstüne ya da altına sığan küçük bir hap olarak kalır. Bir ayar değil, düz bir sabittir: onu değiştirmek
seçicileri değiştirmez. Aynı kümeyi başka yerde kullanabilmen (aynı altısını kendi menünde göstermek, bir emojinin
"hızlı" olup olmadığına bakmak) ve kendi listeni ondan türetebilmen için dışa açılmıştır.

## Tür ve değer

`readonly string[]` — çizildikleri sırayla altı emoji metni: `["❤️", "😂", "😮", "😢", "🙏", "👍"]`. Bazıları birden çok
kod noktasından oluşur (kalp bir varyasyon seçici içerir); bu yüzden tek tek karakterleri değil, metnin tamamını
karşılaştır.

## Kim kullanır

- `layout="row"` (varsayılan) ile ve `emojis` prop'u verilmeden kullanılan `ReactionPicker`.
- ChatThread bir mesajın altında böyle bir seçici açar; yani oradaki hızlı tepkiler bu listedir.

Daha büyük emoji paneli için seçici bunun yerine **EMOJI_SET**'i kullanır (`layout="grid"`).

## Örnek

```tsx
import { ReactionPicker, QUICK_REACTIONS } from "march/ui";

// the same six, plus a team-specific one at the end
const TEAM_REACTIONS = [...QUICK_REACTIONS, "🚀"];

function MessageReactions(props: { mine: string | null; react: (emoji: string) => void }) {
  return <ReactionPicker emojis={TEAM_REACTIONS} selected={props.mine} onPick={props.react} />;
}
```

## Sık yapılan hatalar

- Varsayılanı diziye eleman ekleyerek değiştirmeye çalışmak: türü `readonly`'dir ve tüm seçiciler onu paylaşır. Bunun
  yerine kendi listeni `emojis` ile ver.
- Yerelleştirilmiş adlar beklemek: metinler yalnızca emojidir. Ekran okuyucunun emojinin yerleşik adı yerine "Kalp"
  demesini istiyorsan ReactionPicker'a bir `emojiLabel` fonksiyonu ver.
