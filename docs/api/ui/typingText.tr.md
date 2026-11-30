`typingText(names)`, bir konuşmada kimin yazdığını söyleyen cümleyi etkin dilde kurar: "Deniz yazıyor…", "Deniz ve Ali
yazıyor…", "3 kişi yazıyor…". **TypingIndicator**'ın varsayılan cümlesidir; aynı sözleri başka bir yerde kullanabilmen
için dışa açılmıştır: bir sohbet listesi satırında (son mesaj yerine "yazıyor…"), arka plandaki bir sekmenin belge
başlığında, bir bildirimde.

## Parametreler

- `names` — `readonly string[]`; şu anda yazan kişilerin görünen adları, anılmalarını istediğin sırayla.

## Dönüş değeri

March'ın i18n'i (`t`) üzerinden çevrilmiş bir metin:

- `[]` → `""` (boş, söylenecek bir şey yok);
- tek ad → "Deniz yazıyor…";
- iki ad → "Deniz ve Ali yazıyor…";
- üç ya da daha fazla → "3 kişi yazıyor…" (cümle kısa kalsın diye yalnızca sayı).

Üç nokta tek karakterdir: "…". İngilizcede aynı çağrılar "Deniz is typing…", "Deniz and Ali are typing…", "3 people
are typing…" verir.

## Örnek

```tsx
import { typingText } from "march/ui";

function ChatRow(props: { chat: { title: string; last: string; typing: string[] } }) {
  // while someone types, the preview line shows that instead of the last message
  return <li class="chat-row">
    <b>{props.chat.title}</b>
    <span class="preview">{props.chat.typing.length ? typingText(props.chat.typing) : props.chat.last}</span>
  </li>;
}
```

## Sık yapılan hatalar

- Bir kez çağırıp metni saklamak: kendiliğinden güncellenmez. Adlar ya da dil değişince yeniden çalışsın diye onu
  çizildiği yerde (JSX içinde ya da türetilmiş bir değerde) çağır.
- Kullanıcı kimliği ya da e-posta adresi vermek: cümle tam olarak verdiğini gösterir.
- Ekranda bir TypingIndicator da varken canlı duyuruyu bununla kendin yapmak: gösterge aynı cümleyi zaten duyurur,
  ekran okuyucu iki kez duyar.
