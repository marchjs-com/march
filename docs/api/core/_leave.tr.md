`_leave(value)` async bileşenler için bir derleyici çıktı hedefidir ve `_enter`'ın eşidir. Derleyici bir `async function
Component()` içindeki `await x`'i `_enter(owner, await _leave(x))` biçimine çevirir. `_leave`, beklenen değeri çıkış
tarafında sarar ve ona hiçbir şey yapmaz: `value`'yu değiştirmeden döndürür. Onu siz yazmazsınız.

## Neden var

Çift, duraklamanın iki yanını işaretler. `_leave` fonksiyonun kontrolü bıraktığı yerde (`await`'in içinde), `_enter` ise
kontrolü geri aldığı yerde çalışır. `_leave` geçerli sahibe bilerek dokunmaz. Sahibi temizleseydi, async bir fonksiyonu
beklemeden başlatan çağıran kendi sahibini kaybederdi: iç fonksiyon ilk `await`'ine geldiğinde kontrol senkron olarak
çağırana döner ve çağıranın sahibiyle çalışmaya devam etmesi gerekir. Sahibi geri yüklemesi gereken yalnızca devam eden
koddur (await'ten sonrası) ve bunu `_enter` yapar.

## Nasıl çalışır

Kimlik fonksiyonudur: `_leave(v) === v`. Bir promise için `await _leave(promise)` her zamanki gibi bekler. Üretilen kodda
sabit bir yer tutar; araçlar (ve gelecek sürümler) async bileşenin nerede durduğunu görebilir.

## Parametreler

- `value` — beklenen ifade (promise ya da herhangi bir değer).

## Dönüş değeri

Değiştirilmemiş `value`.

## Örnek

```tsx
// Source: you write plain async/await in a component.
export async function Weather(props: { city: string }) {
  const data = await fetch(`/api/weather?city=${props.city}`).then((r) => r.json());
  return <p>{data.temp}°</p>;
}

// Compiled (simplified):
// async function Weather(props) {
//   const _o = getOwner();
//   const data = _enter(_o, await _leave(fetch(...).then((r) => r.json())));
//   ...
// }
```

## Sık yapılan hatalar

- `_leave`'i kendiniz çağırmak: etkisi yoktur; `await` yazın.
- `_leave`'in varlığını "await'te sahip temizlenir" diye okumak: temizlenmez. Sonrasında ne olduğu için `_enter`'a bakın.
