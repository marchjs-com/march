`<Await>` bir promise'in sonucunu arayüzünüzde gösterir. Promise beklerken yükleniyor görünümü gösterir; çözülünce değerle
birlikte içeriğinizi gösterir; reddedilince hata görünümünü gösterir (ya da hatayı en yakın `<Try>`'a verir). Her fetch için
yazacağınız üç sinyalli düzeni (`loading`, `data`, `error`) sizden alır.

## Ne zaman kullanılır

- Sonradan gelen tek bir değer (fetch, tembel import, veritabanı okuması) ve yükleme ile hatayı yerinde tarif etmek
  istiyorsanız: **Await**.
- Tüm gövdesi veriye bağlı bir bileşen: bileşeni `async` yapın ve üstüne `<Try loading={…}>` koyun. En yakın `<Try>`, bileşenin
  promise'i çözülene kadar yükleniyor görünümünü gösterir.
- Değer akışı (saat, ilerleme): `async function*` generator bileşeni.

## Nasıl çalışır

`<Await>` tek bir iç durum (`pending`, değerli `ok` ya da `err`) ve `props.for`'u çalıştıran tek bir etki oluşturur.

1. Etki `props.for`'u okur. Fonksiyonsa (sinyal, computed ya da herhangi bir fonksiyon) çağrılır ve okuduğu sinyaller
   bağımlılık olur. Başka her şey olduğu gibi kullanılır.
2. Durumu `pending` yapar ve sonucu bekler (`Promise.resolve(p)`; düz değer de çalışır, bir sonraki mikro görevde ilerler).
3. Sonuçlanınca durum `ok` ya da `err` olur ve bölge yeniden çizilir: `children`, `catch` ya da `loading`.

`for` değişirse (sinyalleri değişti ya da başka bir promise verdiniz) eski bekleme bırakılır: etki yeniden çalışır, durum
`pending`'e döner ve eski promise'ten gelen geç cevap yok sayılır. Bu, `for={() => fetchUser($id)}`'yi sırası bozuk gelen
yanıtlara karşı güvenli yapar.

`children` ve `catch` içeriği bileşenin sahibi altında, izlemesiz oluşturulur. `children` `(value) => content` fonksiyonu ya
da sabit içerik olabilir; `catch` `(error) => content` ya da sabit içeriktir. Sinyal ya da computed olan bir fonksiyon
verilirse değerle çağrılmaz, çizilecek içerik sayılır.

## Prop'lar

- `for` — promise, ya da onu döndüren değer / sinyal / fonksiyon. Zorunlu. Yeni promise beklemeyi baştan başlatır.
- `loading` — beklerken gösterilecek şey: içerik ya da içerik döndüren fonksiyon. Varsayılan: hiçbir şey.
- `catch` — reddedilince gösterilecek şey: içerik ya da `(error) => content`. Verilmezse hata en yakın `<Try>`'a (o da yoksa
  yakalanmamış hata olarak konsola) bildirilir ve hiçbir şey çizilmez.
- `children` — promise çözülünce gösterilen içerik ya da `(value) => content`.

## Örnek

```tsx
import { Await, Try } from "march";

async function loadUser(id: string) {
  const res = await fetch(`/api/users/${id}`);
  if (!res.ok) throw new Error("User not found");
  return res.json() as Promise<{ name: string; email: string }>;
}

export function Profile(props: { id: string }) {
  return (
    <Await
      for={() => loadUser(props.id)}
      loading={<p>Loading…</p>}
      catch={(error) => <p role="alert">Could not load: {(error as Error).message}</p>}
    >
      {(user) => <section><h2>{user.name}</h2><p>{user.email}</p></section>}
    </Await>
  );
}
```

`props.id` değişince `loadUser` yeniden çağrılır ve yeni kullanıcı gelene kadar yükleniyor görünümü gösterilir.

## Sık yapılan hatalar

- Yeniden çizilen bir bileşende promise oluşturmayı değer olarak vermek: `for={loadUser(id)}` bileşen çalıştığında bir kez
  değerlendirilir; sinyalleri izlemesi gerekiyorsa `for={() => loadUser(id)}` yazın.
- Çözülmüş promise için bile kısa bir `pending` anı olduğunu unutmak: yükleniyor görünümü yanıp sönebilir. `loading`'i hafif
  tutun ya da hiçbir şey çizmeyin.
- `children`'ı fonksiyon yerine `{user.name}` olarak kullanmak: değer yalnızca `(value) => …` içinde vardır.
