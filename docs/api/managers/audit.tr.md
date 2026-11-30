`audit`, sayfanın bir bölümünü yaygın erişilebilirlik hataları için tarar ve bulduklarını liste olarak döndürür. Hızlı bir
geliştirici kontrolüdür: "hangi görsellerde alt metin yok, hangi düğmelerin adı yok, hangi alanların etiketi yok?".
Tam bir denetim aracının ya da ekran okuyucuyla testin yerini tutmaz, ama en ucuz ve en sık hataları bir saniyede
yakalar. `a11y.audit(root)` aynı işlevin yöneticiye bağlı halidir.

## Ne zaman kullanılır

- Geliştirme sırasında veya testte: bir sayfa ya da bileşen kökünde çalıştırıp boş liste beklersiniz.
- Kendi geliştirici panelinizde veya "erişilebilirlik raporu" ekranınızda.
- Çalışma zamanında bir şeyi düzeltmek için değil; uyumluluk kanıtı olarak da değil: yalnız aşağıdaki kuralları denetler.

## Parametreler ve dönüş değeri

`audit(root?: Element): A11yIssue[]`. Kök verilmezse `a11y.audit()` `document.body`'yi kullanır; çıplak
`audit(undefined)` `[]` döner. Her bulgu `{ rule, message, el }`'dir: `rule` kararlı bir kimlik, `message` İngilizce
metin (arayüz onu `t()` ile çevirir), `el` hatalı öğedir. `[hidden]` veya `[inert]` içindeki öğeler atlanır. Kurallar:

- `img-alt`: `alt` özniteliği olmayan `<img>` (boş `alt=""` sorun değildir; süs görseli demektir).
- `name`: erişilebilir adı olmayan `button`, `a[href]` veya rolü `button`, `link`, `menuitem`, `tab` olan öğe (ad;
  `aria-labelledby`, `aria-label`, `title`, metin ya da içteki görsel/svg etiketinden gelir).
- `label`: `aria-label`, `aria-labelledby`, saran `<label>` ya da `label[for]` olmayan `input`, `select`, `textarea`
  (hidden, button, submit, reset, image türleri hariç).
- `duplicate-id`: daha önce görülmüş bir kimliği taşıyan ikinci öğe.
- `tabindex`: doğal odak sırasını bozan pozitif `tabindex`.
- `heading-order`: birden fazla seviye atlayan başlık (h2'den sonra h4).
- `hidden-focus`: `aria-hidden="true"` içinde odaklanabilir içerik.

## Örnek

```ts
import { a11y } from "march/managers";

// In a dev-only effect or a test: log every problem with the element to inspect
const issues = a11y.audit(document.querySelector("#checkout") ?? undefined);
for (const i of issues) console.warn(`[${i.rule}] ${i.message}`, i.el);

// In a test
expect(a11y.audit(container)).toEqual([]);
```

## Sık yapılan hatalar

- Boş sonucu "erişilebilir" saymak. Renk kontrastı, odak sırası, klavye tuzakları ve anlam denetlenmez.
- Sayfa çizilmeden önce çalıştırmak: DOM'a o anki haliyle bakar.
- `message`'ı çevirmeden son kullanıcıya göstermek. İngilizce kaynak metindir; `t()`'den geçirin.
