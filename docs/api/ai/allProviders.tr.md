`allProviders()`, `march/ai`'ın şu anda bildiği tüm sağlayıcıları döndürür: önce yerleşik `PROVIDERS`, sonra
`registerProvider` ile kaydedilen (ya da `aiKeys`'in kullanıcının kayıtlı ayarlarından yüklediği) özel sağlayıcılar.
Kullanıcıya sağlayıcı listelerken `PROVIDERS` yerine bunu kullanın; kullanıcının eklediklerini yalnız bu liste içerir.

## Ne zaman kullanılır

- Sağlayıcı seçici, anahtar yöneticisi, "hangi sağlayıcının anahtarı var" tablosu: **allProviders()**.
- Yalnız sabit, hazır gelen tablo (bilinen origin'lerden CSP listesi için): `PROVIDERS`.
- Kimliğe göre tek sağlayıcı: `provider(id)`.

## Nasıl çalışır

Her çağrı yeni bir dizi kurar (`[...PROVIDERS, ...custom]`), yani bir anlık görüntüdür: sonradan kaydedilen sağlayıcıyla
güncellenmez. Çizim sırasında ya da `registerProvider` / `aiKeys.addProvider` sonrasında yeniden çağırın. Sıra
sabittir: önce yerleşikler tablo sırasıyla, sonra özel sağlayıcılar kayıt sırasıyla. `aiKeys.list()` anahtarları aynı
sıraya göre dizer.

## Örnek

```tsx
import { allProviders } from "march/ai";

function ProviderPicker(props: { onPick: (id: string) => void }) {
  // built-in and user-added providers, read when the component is created
  const list = allProviders();
  return <select on:change={(e) => props.onPick((e.target as HTMLSelectElement).value)}>
    <For each={list}>{(p) => <option value={p().id}>{p().name}</option>}</For>
  </select>;
}
```

## Sık yapılan hatalar

- Diziyi modül sabitinde tutmak: sonradan kaydedilen sağlayıcıları kaçırır. Çizimin yapıldığı yerde çağırın.
- Sağlayıcı eklemek için sonucu değiştirmek: bu bir kopyadır; `registerProvider` kullanın.
- Özel sağlayıcıların `keyUrl` ya da `models` alanı olduğunu sanmak: `keyUrl` boştur, önerilen model yoktur.
