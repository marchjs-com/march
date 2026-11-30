`feedbackFeature`, `features={{ feedback: … }}`'un arkasındaki hazır düzen özelliğidir: sayfa köşesinde küçük bir
"Feedback" düğmesi. Basılınca çok satırlı bir metin alanı olan bir pencere açılır; kişinin yazdığı senin `onSubmit`
işlevine verilir ve "Thanks for your feedback!" bildirimi bunu doğrular. Metni bir yere göndermek (kendi API'n, bir iş
takip aracı, bir e-posta servisi) sana kalmıştır. Varsayılan olarak kapalıdır.

## Ne zaman kullanılır

- Kullanıcılardan ek bir sayfa olmadan, bağlamında kısa yorumlar almak istediğin beta sürümler, iç araçlar ve yeni
  özellikler.
- Yapılandırılmış bir form (puan, kategori, ekran görüntüsü): kendi pencereni kur; bu yalnızca tek bir mesaj ister.

## Nasıl çalışır

Özellik başlarken köşeye (varsayılan `bottom-end`, sıra 10; böylece kenara daha yakın kalan sıra 0'daki başa dön
düğmesinden sonra gelir) bir sarmalayıcı ekler ve ilk boyamadan sonra `Button`'ı kendi parçasında yükleyip oraya küçük
bir düğme çizer. Tıklanınca pencere modülünü yükler ve senin `title` ve `messageLabel` değerlerinle, çok satırlı bir
alanla `prompt` açar:

- İptal, Escape ya da boş mesaj: hiçbir şey olmaz.
- Bir mesaj: `await onSubmit(text)`. `onSubmit` bir promise döndürürse teşekkür onu bekler.
- Sonra, `thanks` `false` değilse bildirim modülü yüklenir ve `thanks` metniyle bir başarı bildirimi gösterilir.

`onSubmit` hata fırlatırsa ya da promise'i reddedilirse teşekkür gösterilmez; özellik yakalanmamış bir ret yerine bir
tehlike bildirimi ("Geri bildirimin gönderilemedi.") gösterir. Kendi iletini istiyorsan hataları `onSubmit` içinde kendin
yakala. Düzen gidince düğme kaldırılır.

## Seçenekler

- `onSubmit` — `(text: string) => unknown`, async olabilir. Verilmezse mesaj atılır (yalnızca teşekkür görünür).
- `corner` — varsayılan `"bottom-end"`.
- `label` — düğme metni. Varsayılan "Feedback".
- `title` — pencere başlığı. Varsayılan "Feedback".
- `messageLabel` — metin alanının etiketi. Varsayılan "Your message".
- `thanks` — bildirim metni (varsayılan "Thanks for your feedback!") ya da bildirim istemiyorsan `false`.

Bütün varsayılanlar çevrilir.

## Örnek

```tsx
import { Layout, toast } from "march/ui";
import { Outlet } from "march/router";

// The feature's own thank-you is off (thanks: false): this function reports success and failure itself.
async function sendFeedback(text: string) {
  try {
    const res = await fetch("/api/feedback", { method: "POST", body: JSON.stringify({ text, page: location.pathname }) });
    if (!res.ok) throw new Error(res.statusText);
    toast("Thanks! We read every message.", { kind: "success" });
  } catch {
    toast("Could not send. Please try again.", { kind: "danger" });
  }
}

export const BetaLayout = () =>
  <Layout features={{
    feedback: { onSubmit: sendFeedback, thanks: false, label: "Ideas?", messageLabel: "What should we improve?" },
  }}>
    <Outlet />
  </Layout>;
```

## Sık yapılan hatalar

- `onSubmit`'i unutmak: kişiler teşekkür alır ama mesajları hiçbir yere gitmez.
- Bir sohbet balonuyla aynı köşeye koymak: ikisi o köşede sıraya göre dizilir; birini `corner` ile taşı.
