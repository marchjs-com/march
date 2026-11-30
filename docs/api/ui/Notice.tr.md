`Notice`, `Alert`'in başka bir adıdır: aynı fonksiyon ikinci kez dışa aktarılmıştır (`Notice === Alert`).
Bazı ekipler sayfadaki kalıcı mesaja "notice" der ve önce bu kelimeyi arar; bu yüzden vardır. Prop'larda, ürettiği
HTML'de, sınıflarda ve davranışta hiçbir fark yoktur. Alert sayfasındaki her şey geçerlidir: beş ton (`info`,
`success`, `warn`, `danger`, `neutral`), isteğe bağlı kalın `title`, tonun ikonu, metnin yanında ya da altında bir
`action` ve mesajı kaldırıp `onDismiss`'i çağıran isteğe bağlı × düğmesi (`dismissable`).

## Ne zaman kullanılır

Kodunda hangisi daha iyi okunuyorsa o adı kullan; ama bir projede tek bir ad seç ki aramalar her mesajı bulsun.
Belgeler, örnekler ve bileşen galerisi `Alert` adını kullanır. `Notice` da `<div class="m-alert">` çizer; `.m-alert`'i
arayan stiller ve testler ikisini de yakalar.

## Nasıl çalışır

Aynı fonksiyon olduğu için `Alert` için kaydedilmiş bir uzantı (`extend(Alert, …)`, `intercept(Alert, …)`)
`<Notice>` yazdığın yerde de çalışır; `m:parts={{ Alert: { … } }}` da ona ulaşır. Rol yine tona göre belirlenir:
`danger` ve `warn` için `role="alert"`, diğerlerinde `role="status"`.

## Örnek

```tsx
import { Notice } from "march/ui";

function ReadOnlyBanner(props: { owner: string }) {
  // exactly the same as <Alert tone="neutral" …>
  return <Notice tone="neutral" title="Read-only">
    This project belongs to {props.owner}. Ask them for edit access.
  </Notice>;
}
```

## Sık yapılan hatalar

- Notice'e özel prop ya da stil aramak: yoktur. Alert sayfasını oku.
- Aynı kod tabanında `Alert` ve `Notice`'i karıştırmak: çalışır, ama insanlar iki ayrı ad aramak zorunda kalır.
