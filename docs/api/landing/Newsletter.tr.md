`Newsletter`, bir açılış sayfası için e-posta kayıt formudur: bir alan ve bir düğme; etraflarında insanların beklediği
durumlarla. Adres gönderilirken düğme bir spinner gösterir; başarısız olursa alan sarsılır ve mesaj duyurulur; işe yararsa
form katlanıp kaybolur ve bir onay işareti ile teşekkür satırı belirir. Siz adresi kaydeden tek bir işlev verirsiniz;
doğrulama, durumlar ve hareket halledilir.

## Ne zaman kullanılır

- Sayfa sonunda ya da altbilgide "haberdar ol" kutusu: **Newsletter**.
- Alan değil düğmelerden oluşan kapanış eylem çağrısı: `CtaBand`.
- Birkaç alanlı ve şemalı daha uzun bir form: formlar modülü (`march/forms`).

## Nasıl çalışır

`Newsletter` bir kez çalışır ve isteğe bağlı bir başlık (`SectionHead`'in çizdiği `title` ve `lead`), formu ve isteğe bağlı
bir `note` içeren bir `div.m-nl` çizer. Kök sınıf durumu taşır: `is-idle`, `is-pending`, `is-error`, `is-done`.

Gönderilince (alanda Enter ya da düğme):

1. Adres kırpılır ve basit bir kalıba (`ad@alanadı.uzantı`, boşluk yok) karşı denetlenir. Uymazsa alan "geçersiz" mesajını
   gösterir ve sarsılır; `onSubmit` **çağrılmaz**. Bu bir kolaylık denetimidir, adresin var olduğunun kanıtı değil;
   sunucuda yeniden doğrulayın.
2. Aksi halde durum `pending` olur: düğme spinner'ını gösterir ve devre dışı kalır.
3. `onSubmit(email)` beklenir. Bir promise döndürebilir. **Hata fırlatmak ya da reddetmek** bir hata gösterir: fırlatılan
   hatanın mesajı, yoksa `labels.error` metni ("Something went wrong. Please try again."). Alan sarsılır ve mesaj alanın kendi hata satırında belirir; bu satırın yeri
   ayrılmıştır, bu yüzden hiçbir şey kaymaz.
4. Başarıda form katlanır ve teşekkür satırı (`done`, varsayılan "Thanks! Check your inbox.") bir onay işaretiyle belirir
   (`doneIcon`: `true`, `false` ya da kendi düğümünüz) ve nazikçe bir durum olarak duyurulur. Form geri gelmez.

`layout="inline"` (varsayılan) alanı ve düğmeyi tek satıra koyar; `"stacked"` alt alta koyar. `motion={false}` durumları
sarsılma ve katlanma olmadan değiştirir; azaltılmış hareket de hareketi kaldırır.

## Prop'lar

- `onSubmit` (zorunlu) — `(email: string) => unknown | Promise<unknown>`.
- `title`, `lead`, `note` — başlık, altındaki metin, formun altındaki küçük yazı.
- `placeholder` (varsayılan "you@example.com"), `button` (varsayılan "Subscribe"), `done`.
- `layout` — `"inline"` (varsayılan) ya da `"stacked"`.
- `labels` — `email` (alanın erişilebilir adı, varsayılan "Email address"), `invalid`, `error`; varsayılanlar çevrilmiştir.
- `doneIcon`, `motion`, `class`.

## Örnek

```tsx
import { Newsletter } from "march/landing";

async function subscribe(email: string): Promise<void> {
  const res = await fetch("/api/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email }),
  });
  // throwing shows the message under the field
  if (res.status === 409) throw new Error("You are already on the list.");
  if (!res.ok) throw new Error("The server said no. Please try again.");
}

function Footer() {
  return <Newsletter
    layout="stacked"
    title="Stay in the loop"
    lead="One short email a month. No spam."
    button="Join"
    note="You can unsubscribe at any time."
    onSubmit={subscribe}
  />;
}
```

## Erişilebilirlik ve klavye

Alan, erişilebilir adı, `autocomplete="email"` ve telefonlarda e-posta klavyesi olan bir `email` girdisidir.
`required`'dır, ama form tarayıcının kendi baloncuklarını kapatır (`novalidate`); böylece hata sayfanın biçiminde çıkar ve
alanın hata satırından okunur. Başarı satırının `role="status"` rolü vardır. Başlık varsa form onunla etiketlenir.

## Sık yapılan hatalar

- `onSubmit` içinde hataları yutmak: yakalayıp dönerseniz form işin yürüdüğünü sanır ve teşekkürü gösterir. Yeniden
  fırlatın.
- Ön yüz denetimine güvenmek: sunucuda doğrulayın ve yinelenenleri ayıklayın.
- Başarıdan sonra formun geri gelmesini beklemek: gelmez; ikinci bir kayıt için bileşeni yeniden oluşturun.
- Gizlilik metnini `title` içine koymak: `note` kullanın.
