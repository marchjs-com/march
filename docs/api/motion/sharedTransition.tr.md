`sharedTransition`, bir öğenin bir görünümden diğerine yolculuk ediyormuş gibi görünmesini sağlar. Kapak resimli bir
proje kartı ayrıntı sayfasını açar; kart kaybolup yeni sayfa belirmek yerine resmin kendisi sayfanın üstündeki büyük
kapağa dönüşüyormuş gibi görünür. Hangi öğeden başlanacağını, sonraki görünümü çizen kodu ve sonraki görünümde onu
alacak öğeyi işaretleyerek belirtirsiniz.

## Ne zaman kullanılır

- Aynı sayfada ayrıntı görünümünü açan liste ya da ızgara öğesi (karttan sayfaya, küçük resimden büyük görünüme):
  **sharedTransition**.
- Yönlendirici gezinmesinde aynı etki: her iki öğeye `data-m-shared={id}` verin ve `pageTransitions()` kullanın;
  yönlendirici her değişimde bunu yapar.
- Düğmenin diyaloğa dönüşmesi (aynı resim değil, kap): `morph`.

## Nasıl çalışır

`await sharedTransition(name, from, update)` çağırırsınız:

1. `from`, hareketi başlatan mevcut görünümdeki öğedir (kartın resmi).
2. `update`, sonraki görünümü çizen fonksiyondur (async olabilir). Yeni görünüme `data-m-shared={name}` taşıyan bir
   öğe koymalıdır: hedef odur.
3. **View Transitions API** varsa tarayıcı anlık görüntü alır, `from` ve hedef aynı `view-transition-name`'i alır
   (CSSOM ile yazılır ve silinir, stil dizesi yok) ve tarayıcı aralarında dönüşüm yapar.
4. Yoksa March, `from`'un bir kopyasını efekt katmanında eski yerinde tutar, `update`'i çalıştırır ve
   `morph(kopya, hedef, { mode: "scale", duration: 560, easing: "expo" })` oynatır; yeni öğe eskisinin kutusundan
   büyür. Kopya bitince kaldırılır.
5. `from` yoksa, hareket azaltılmışsa ya da motor duraklatılmışsa yalnızca `update` çalışır ve tamamlanır: görünümler
   sadece yer değiştirir.

Söz, geçiş bittiğinde çözülür. Hedef bulunamazsa görünüm dönüşümsüz değişir.

## Parametreler

- `name` — ortak ad: hedefteki `data-m-shared` ile eşleşmelidir (harf, rakam, `-`, `_` en güvenlisidir).
- `from` — başlangıç öğesi ya da `null`.
- `update` — `() => void | Promise<void>`; sonraki görünümü burada çizin.
- `options.duration` — yedek dönüşümün ms'si, varsayılan 560.

## Dönüş değeri

`Promise<void>`: bittiğinde çözülür.

## Örnek

```tsx
import { sharedTransition } from "march/motion";

function Projects(props: { items: { id: string; title: string; cover: string }[] }) {
  let $open: { id: string; title: string; cover: string } | null = null;
  const open = async (p: { id: string; title: string; cover: string }, e: MouseEvent) => {
    const img = (e.currentTarget as HTMLElement).querySelector("img");
    // the cover picture flies into the detail view's cover
    await sharedTransition(`project-${p.id}`, img, () => { $open = p; });
  };
  return (
    <If when={$open}>
      {(p) => <article><img data-m-shared={`project-${p.id}`} src={p.cover} alt="" /><h1>{p.title}</h1></article>}
      <Else>
        <ul>{props.items.map((p) => <li on:click={(e: MouseEvent) => open(p, e)}><img src={p.cover} alt="" />{p.title}</li>)}</ul>
      </Else>
    </If>
  );
}
```

## Sık yapılan hatalar

- `data-m-shared`'i `update` bittikten sonra (örneğin async bir etkide) koymak: hedef, `update` çözüldükten hemen sonra
  aranır.
- Yeni görünümde aynı adlı iki öğe: belgedeki ilki kazanır.
- Görünümler arasında içeriği değişen öğelerde kullanmak: dönüşüm eski öğenin bir resmidir; aynı resim ya da blok için
  kullanın.
