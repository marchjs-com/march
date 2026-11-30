`yieldToMain()` tarayıcının ana iş parçacığını bir an geri verir; böylece tarayıcı boyama yapabilir, bir tıklamaya yanıt
verebilir ya da bir animasyon karesi çalıştırabilir, sonra kodun kaldığı yerden devam eder. Uzun döngülerde ya da ağır
hazırlıkta, tek bir iş parçasının sayfayı yaklaşık 50 milisaniyeden fazla tıkamaması için kullan (sayfayı donmuş
gösteren "uzun görev" sınırı). Bir söz (promise) döndürür; onu `await` edersin.

## Ne zaman kullanılır

- Büyük bir listeyi işlemek ya da döngüyle çok sayıda öğe oluşturmak: kaydırma ve animasyon akıcı kalsın diye birkaç
  milisaniyelik iş sonrası bırak.
- Birkaç ağır işi art arda başlatmak (grafik kurmak, veri ayrıştırmak): aralarına `await yieldToMain()` koy.
- Belirli bir kareye ait iş (düzeni oku, sonra yaz): DOM okuma ve yazmaları kareye toplayan `measure()` ve `mutate()`;
  `yieldToMain` işi bölmek içindir, zamanlamak için değil.
- Paralel çalışabilecek gerçekten ağır hesaplama: onu bir Web Worker'a taşı.

## Nasıl çalışır

Tarayıcıda `scheduler.yield()` varsa (Chrome ve diğer Chromium tarayıcıları) onu çağırır: kodun tarayıcı sırasını aldıktan
sonra devam eder ve devam eden iş sıradan görevlerden yüksek öncelik taşır; böylece döngün ilgisiz işlerin arkasında
sıkışmaz. Yoksa `setTimeout(resolve, 0)` kullanır; bu bir makrogörevdir: tarayıcı sırasını alır ve sonra devam edersin
(tarayıcı kısıtlaması zaman aşımını birkaç milisaniye geciktirebilir). Bir şey döndürmez (`Promise<void>`). Bağımsız
değişken almaz. Bütçeyi aşıp aşmadığını denetlemez; ne zaman çağıracağına sen karar verirsin.

## Dönüş değeri

Ana iş parçacığı başka işleri çalıştırma şansı bulduktan sonra çözülen bir `Promise<void>`.

## Örnek

```ts
import { yieldToMain } from "march/motion";

// Build 5,000 rows without freezing the page: yield about every 12 ms.
async function fillTable(tbody: HTMLElement, rows: string[][]) {
  let last = performance.now();
  for (const cells of rows) {
    const tr = document.createElement("tr");
    for (const text of cells) {
      const td = document.createElement("td");
      td.textContent = text;
      tr.append(td);
    }
    tbody.append(tr);
    if (performance.now() - last > 12) {
      await yieldToMain(); // the browser can paint and handle input here
      last = performance.now();
    }
  }
}
```

## Sık yapılan hatalar

- Büyük bir döngünün her turunda `await` etmek: her bırakmanın küçük bir maliyeti vardır; zamana göre (yukarıdaki gibi) ya da
  her N öğede bir bırak.
- `await` sonrasında sayfanın hemen boyanmasını beklemek: tarayıcı boyama şansı bulmuştur ama kendi takvimine göre boyar.
- Atomik olması gereken kodda (birlikte görünmesi gereken birkaç DOM parçasını değiştirirken) çağırmak: bırakma sırasında
  başka kod çalışabilir, yarım kurulmuş durum görünebilir.
