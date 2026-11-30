`RichTextEditor`, kişilerin yazarken metni biçimlendirdiği bir yazı kutusudur: başlıklar, kalın, italik, listeler, alıntılar,
bağlantılar, kod, @anmalar ve :emoji. Kişiler biçimlenmiş sonucu görür (Markdown simgelerini değil), ama uygulamanın
sakladığı değer Markdown'dır: kaydetmesi, aratması, karşılaştırması ve sonra çizmesi kolay düz bir dize. Düz bir textarea'nın
çok çıplak, tam sayfa bir düzenleyicinin çok fazla olduğu yorumlar, gönderiler, notlar ve açıklamalar için kullan.

## Ne zaman kullanılır

- Markdown olarak sakladığın biçimli kullanıcı metni: yorumlar, mesajlar, görev açıklamaları, biyografiler.
- Markdown bilen ve simgelerini görüp kaynağı düzenlemek isteyen kişiler: **MarkdownEditor**.
- Yalnızca düz metin: **Textarea**. Ek dosyalı ve gönder düğmeli sohbet girişi: **ChatComposer**.
- Yapılandırılmış bir belge (bloklar, tablolar, görseller, birlikte çalışma): bu farklı bir düzenleyici türüdür; bu bileşen
  bilerek küçük bir alt küme tutar.

## Nasıl çalışır

Düzenleme alanı, çocukları bloklar olan bir `contenteditable` öğesidir: paragraf, başlık 2, başlık 3, alıntı, madde
işaretli ve numaralı listeler, kod bloğu ve çizgi. Düzenleyici bu DOM'u doğrudan işler ve her değişiklikte Markdown'a
çevirir (`value`, `bind:value` ve `onChange` Markdown dizesini alır). Dışarıdan değişen bir değer (`$text`'i sen
ayarlarsın) düzenleyiciye yeniden ayrıştırılarak yüklenir.

- Yalnızca küçük, güvenli bir alt küme vardır: kalın, italik, üstü çizili, satır içi kod, bağlantılar ve anma çipleri.
  Kişilerin yapıştırdığı metin March'ın izin listesinden geçirilerek temizlenir (betik, stil ya da bilinmeyen öğe yok);
  yapıştırılan HTML bu alt kümeye dönüşür ve Markdown'a benzeyen yapıştırılmış metin yorumlanır. Görseller desteklenmez.
- Yazarken Markdown kısayolları satırı dönüştürür: başlıklar için `# ` ve `## `, liste için `- ` ya da `* `, numaralı
  liste için `1. `, alıntı için `> `, kod bloğu için üç ters tırnak ve bir boşluk. `shortcuts={false}` ile kapat.
- `@` yazmak `mentions` listesini açar (bir dizi ya da sunucu araması için `(query) => items | Promise` işlevi). Seçilen
  anma düzenlenemeyen bir çip olur ve Markdown'da `[@Ad](mention:id)` olarak saklanır. `:` yazmak emoji önerilerini açar
  (`emoji={false}` kapatır, bir dizi yerleşik kümenin yerini alır).
- Geri al ve yinele kendi geçmişini tutar; yazma salvosu ya da eylem başına bir adım. `history` ile bunu uygulamanın geri
  kalanıyla paylaşabilirsin. Araç çubuğunun basılı görünümü imlecin altındaki biçimi izler.
- Alt kısım sözcük ve karakter sayısını ve `@` ile `:` hakkında bir ipucunu gösterir; `counter={false}` alt kısmın
  tamamını, `hint={false}` yalnızca ipucunu kaldırır.
- Çerçeve (kenarlık, odak halkası, çubuklar) EditorFrame'den, düğmeler FormatToolbar'dan gelir.

## Prop'lar

- `value`, `bind:value`, `onChange` - Markdown dizesi (varsayılan boş).
- `placeholder` - düzenleyici boşken gösterilir.
- `toolbar` - `true` (varsayılan: DEFAULT_TOOLS), hiç istemiyorsan `false` (klavye kısayolları yine çalışır) ya da araç adları
  dizisi; `"|"` ayırıcı çizer. `toolIcons` bir ikonu değiştirir, `labels.tools` bir düğmeyi yeniden adlandırır.
- `mentions`, `emoji`, `shortcuts` - yukarıya bak.
- `rows` - satır cinsinden en küçük yükseklik (varsayılan 6); alan içeriğiyle büyür.
- `counter`, `hint` - alt kısım.
- `history` - kayıt yapılacak geri alma yığını (`undoStack()` ile oluştur); varsayılan: düzenleyicinin kendisi.
- `api` - düzenleyiciyi dışarıdan yönetmek için (bir yapay zekâ asistanı düğmesi, bir şablon seçici)
  `{ focus, markdown, setMarkdown, insert, exec, undo, redo, history }` ile bir kez çağrılır. `setMarkdown` tek bir geri
  alma adımıdır.
- `labels` - her metin (düzenleyici adı, araç çubuğu, bağlantı paneli, öneriler, sayaç); varsayılanlar çevrilmiştir.
- `disabled`, `readonly`, `required`, `name`, `id`, `aria-*`, `onFocus`, `onBlur`, `class` - olağan form denetimi prop'ları.

## Örnek

```tsx
import { RichTextEditor } from "march/ui";
import { Markdown } from "march/forms";

const team = [
  { id: "u1", label: "Deniz Aydin", hint: "Design" },
  { id: "u2", label: "Mert Kaya", hint: "Engineering" },
];

export function CommentBox() {
  let $text = "";
  let $api: { insert(md: string): void } | undefined;

  return (
    <div>
      <RichTextEditor
        bind:value={$text}
        mentions={team}
        placeholder="Write a comment..."
        api={(a) => ($api = a)}
      />
      <button on:click={() => $api?.insert("**Done** ")}>Insert text</button>
      {/* The stored value is Markdown: render it with Markdown */}
      <Markdown source={$text} />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

Yazı alanında `role="textbox"`, `aria-multiline` ve erişilebilir bir ad vardır ("Rich text editor" ya da senin
`aria-label`'ın); tek bir Tab durağıdır ve `aria-invalid` ile `aria-describedby`'a uyar. Araç çubuğu etiketli bir araç
çubuğudur: tek Tab durağı, içinde ok tuşları; her düğmenin bir adı ve kısayolu (`aria-keyshortcuts`) vardır. Kısayollar:
Ctrl/Cmd+B kalın, I italik, E kod, K bağlantı, Shift+X üstü çizili, Shift+7 / 8 / 9 sırasıyla numaralı liste, madde işaretli
liste, alıntı; Alt+0 / 2 / 3 paragraf ya da başlık; bir de geri al ve yinele tuşları. Öneri listesinde ArrowUp / ArrowDown
gezinir, Enter ya da Tab seçer, Escape kapatır; düzenleyici açık listeyi ve vurgulanan seçeneği duyurur.

## Sık yapılan hatalar

- HTML saklamak ya da karşılaştırmak: değer Markdown'dır. Göstermek için `Markdown` ile çiz.
- Her Markdown özelliğini beklemek: tablolar ve görseller alt kümede yoktur.
- `mentions`'a bir işlev verip yavaş döndürmek: `@`'tan sonra her tuş vuruşunda çalışır.
- `value`'yu her tuş vuruşunda eski bir kopyadan ayarlamak: düzenleyici ve durumun çatışmaması için `bind:value` kullan.
