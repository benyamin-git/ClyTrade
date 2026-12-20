# محاسبات

## چه کاری انجام می‌دهد

ماشین‌حساب اندازهٔ پوزیشن، مارجین، R/R، سود و زیان خالص، نرخ برد سربه‌سر، امید ریاضی و لیکویید شدن را بر اساس ورودی‌های شما محاسبه می‌کند. نتایج همان‌طور که تایپ می‌کنید به‌روز می‌شوند؛ ورودی‌ها با جابه‌جایی میان زبانه‌ها باقی می‌مانند و با بارگذاری کامل صفحه بازنشانی می‌شوند. **پاک کردن (Clear)** کارمزد و مارجین نگهداری پیش‌فرض تنظیمات را برمی‌گرداند و ریسک (Risk) را خالی می‌گذارد.

## ورودی‌ها

- **ریسک (Risk)** — مبلغ ارزی اختیاری. خالی بودن به‌ترتیب از درصد ریسک حساب در تنظیمات × حجم حساب و سپس یک‌هشتم کِلی (Kelly) وقتی نرخ برد و R/R موجود باشد استفاده می‌کند.
- **قیمت ورود (Entry price)** — الزامی، بزرگ‌تر از 0.
- **قیمت تارگت (Target price)** — اختیاری؛ باید برای جهت تشخیصداده‌شده در سمت درست ورود باشد.
- **قیمت حد ضرر (Stop price)** — اختیاری؛ باید برای جهت تشخیصداده‌شده در سمت درست ورود باشد.
- **کارمزد هر سمت % (Fee per side %)** — 0 تا 100 (شامل)؛ مقدار بالای 100 نتیجه‌ای نشان نمی‌دهد. خالی بودن نتیجه‌های وابسته به کارمزد را با راهنما پنهان می‌کند؛ سطوح، اهرم و لیکویید شدن همچنان نمایش داده می‌شوند.
- **اهرم (Leverage)** — خالی از حداکثر محاسبه‌شده استفاده می‌کند. مقدار دستی اولویت دارد و اگر لیکویید شدن پیش از حد ضرر باشد هشدار می‌دهد.
- **مارجین نگهداری % (Maintenance margin %)** — 0 تا 100، از پیش از تنظیمات پر می‌شود.
- **نرخ برد % (Win rate %)** — 0 تا 100، اختیاری؛ برای کِلی و امید ریاضی استفاده می‌شود.

حجم حساب و ریسک هر معامله از **تنظیمات** می‌آیند. واحد پول فقط جنبهٔ نمایشی دارد.

## نتایج

- **R/R** — پاداش خالص هر واحد تقسیم بر زیان هر واحد؛ وقتی کارمزد از پاداش تارگت بیشتر شود خالی می‌ماند.
- **مارجین لازم (Required margin)** — ارزش پوزیشن تقسیم بر اهرم استفاده‌شده، به‌همراه درصد آن از حساب وقتی حجم حساب تعیین شده باشد.
- **ارزش پوزیشن (Notional)** — اندازهٔ واحد × قیمت ورود.
- **سایز واحد (Unit size)** — مبلغ ریسک تقسیم بر زیان هر واحد.
- **فاصلهٔ حد ضرر / تارگت** — فاصلهٔ قیمت از ورود و درصد آن از ورود.
- **فاصلهٔ لیکویید شدن / قیمت لیکویید شدن** — برآورد مارجین ایزوله از اهرم و مارجین نگهداری.
- **سود و زیان خالص (Net PnL)** — سود در تارگت پس از کارمزد.
- **نرخ برد سربه‌سر (Break-even win rate)** — نرخ برد لازم برای سربه‌سر شدن در R/R کنونی؛ وقتی R/R موجود نباشد خالی می‌ماند.
- **امید ریاضی (Expectancy)** — نتیجهٔ مورد انتظار بر حسب R با نرخ برد و R/R واردشده؛ وقتی R/R موجود نباشد خالی می‌ماند.
- **ریسک پیشنهادی (Recommended risk)** — یک‌هشتم کِلی به‌صورت درصدی از حساب.
- **حداکثر اهرم (Maximum leverage)** — بزرگ‌ترین مضرب 5 که 20% فراتر از حد ضرر نگه می‌دارد و وقتی خالی باشد به‌عنوان جای‌نگهدار اهرم نشان داده می‌شود.

## فرمول‌ها

در این فرمول‌ها `entry`، `target` و `stop` قیمت‌های ورودی‌اند، `feePercent` و `maintenanceMarginPercent` درصدند نه کسر، و جهت تشخیص‌داده‌شده لانگ یا شورت است.

$$
feePerSide = \frac{feePercent}{100}
$$

$$
stopDistance = \begin{cases} entry - stop & \text{long} \\ stop - entry & \text{short} \end{cases}
$$

$$
stopDistancePercent = 100 \times \frac{stopDistance}{entry}
$$

$$
targetDistance = \begin{cases} target - entry & \text{long} \\ entry - target & \text{short} \end{cases}
$$

$$
targetDistancePercent = 100 \times \frac{targetDistance}{entry}
$$

$$
\begin{gathered}
lossPerUnit = stopDistance \\
+ (entry + stop) \times feePerSide
\end{gathered}
$$

$$
\begin{gathered}
netRewardPerUnit = targetDistance \\
- (entry + target) \times feePerSide
\end{gathered}
$$

$$
rr = \frac{netRewardPerUnit}{lossPerUnit}
$$

$$
winRate = \frac{winRatePercent}{100}
$$

$$
kellyFraction = winRate - \frac{1 - winRate}{rr}
$$

$$
\begin{gathered}
recommendedRiskPercent = \\
\frac{\max(0, kellyFraction)}{8} \times 100
\end{gathered}
$$

$$
\begin{gathered}
riskAmount = risk \quad \text{when Risk is typed} \\
accountSize \times \frac{riskPercent}{100} \\
\text{when risk per trade is set in Preferences} \\
accountSize \times \frac{recommendedRiskPercent}{100} \\
\text{otherwise, when Kelly is available}
\end{gathered}
$$

$$
unitSize = \frac{riskAmount}{lossPerUnit}
$$

$$
notional = unitSize \times entry
$$

$$
\begin{gathered}
maximumSafeLeverage = \\
\frac{100}{\begin{gathered} stopDistancePercent \times (1 + 0.2) \\ + maintenanceMarginPercent \end{gathered}}
\end{gathered}
$$

$$
\begin{gathered}
maximumLeverage = \max\bigg(1, \\
\left\lfloor \frac{maximumSafeLeverage}{5} \right\rfloor \times 5\bigg) \\
\text{when } maximumSafeLeverage \ge 1; \\
\text{otherwise none}
\end{gathered}
$$

$$
\begin{gathered}
leverageUsed = leverage \quad \text{when Leverage is typed} \\
maximumLeverage \quad \text{otherwise}
\end{gathered}
$$

$$
requiredMargin = \frac{notional}{leverageUsed}
$$

$$
requiredMarginPercent = 100 \times \frac{requiredMargin}{accountSize}
$$

$$
pnl = unitSize \times netRewardPerUnit
$$

$$
\begin{gathered}
liquidationDistancePercent = \frac{100}{leverageUsed} \\
- maintenanceMarginPercent
\end{gathered}
$$

$$
\begin{gathered}
liquidationDistance = entry \\
\times \frac{liquidationDistancePercent}{100}
\end{gathered}
$$

$$
\begin{gathered}
liquidationPrice = \\
\begin{cases}
entry \times \left(1 - \frac{liquidationDistancePercent}{100}\right) & \text{long} \\
entry \times \left(1 + \frac{liquidationDistancePercent}{100}\right) & \text{short}
\end{cases}
\end{gathered}
$$

$$
\begin{gathered}
liquidationBeforeStop = \\
liquidationDistancePercent \\
\le stopDistancePercent
\end{gathered}
$$

$$
breakEvenWinRatePercent = \frac{100}{1 + rr}
$$

$$
expectancyR = winRate \times rr - (1 - winRate)
$$

## فرض‌ها

- کارمزد بر ارزش پوزیشن (notional) در ورود و در خروج دریافت می‌شود.
- فرض می‌شود حد ضرر و تارگت دقیقاً روی قیمت خود پر می‌شوند — بدون اسلیپیج (slippage) و بدون فاندینگ (funding).
- لیکویید شدن با مارجین ایزوله (isolated margin) با واریز کامل مارجین پوزیشن و بدون وثیقهٔ اضافه برآورد می‌شود. فرمول صرافی‌ها کمی متفاوت است، پس آن را برآورد برنامه‌ریزی (planning estimate) بدانید.
- حداکثر اهرم حاشیهٔ 20% فراتر از حد ضرر را نگه می‌دارد و به بزرگ‌ترین مضرب 5 به پایین گرد می‌شود. اهرم دستی بالاتر از آن هنگام لیکویید شدن پیش از حد ضرر هشدار می‌دهد.
- فاصله‌ها و درصدها نسبت به قیمت ورود اندازه‌گیری می‌شوند.
- نتیجه‌هایی که به ورودی ناموجود نیاز دارند خالی می‌مانند. سطوح حد ضرر یا تارگت در سمت اشتباه برای آن سمت فاصله یا پاداشی تولید نمی‌کنند.
- جایگزین‌های ریسک و نتیجه‌های «درصد از حساب» به حجم حساب مثبت نیاز دارند؛ ریسک ارزی واردشده بدون آن هم کار می‌کند.
- ریسک پیشنهادی فرض می‌کند نرخ برد و R/R برآوردهای پایداری‌اند؛ کِلی به هر دو حساس است.

## مثال عددی

حجم حساب \$10,000 است و ریسک هر معامله‌ای در تنظیمات تعیین نشده. ریسک \$500، قیمت ورود \$100، قیمت تارگت \$110، قیمت حد ضرر \$95 و کارمزد هر سمت 0.1% را وارد کنید، اهرم را خالی بگذارید و مارجین نگهداری 0.5% و نرخ برد 50% بگذارید.

- جهت **لانگ** است؛ فاصلهٔ حد ضرر \$5 (5%) و فاصلهٔ تارگت \$10 (10%) است.
- زیان هر واحد `5 + (100 + 95) × 0.001 = 5.195` و پاداش خالص هر واحد `10 − (100 + 110) × 0.001 = 9.79` است، پس R/R برابر **1.8845** و نمایش‌داده‌شده **1.88R** است.
- کِلی `0.5 − 0.5 / 1.8845 = 0.2347` است؛ ریسک پیشنهادی **2.9335%** (**\$293.35**) است. چون ریسک \$500 وارد شده، ماشین‌حساب همان **\$500** را به‌عنوان مبلغ ریسک نگه می‌دارد.
- اندازهٔ واحد `500 / 5.195 = 96.2464` و ارزش پوزیشن **\$9,624.64** است.
- حداکثر اهرم `100 / (5 × 1.2 + 0.5) = 15.38` است که به **15×** گرد می‌شود.
- مارجین لازم `9,624.64 / 15 = 641.64` است، یعنی **\$641.64** (**6.42%** از حساب).
- سود و زیان خالص در تارگت **\$942.25** است.
- فاصلهٔ لیکویید شدن **6.1667%** (\$6.17) و قیمت لیکویید شدن **\$93.83** است. چون 6.1667% از فاصلهٔ 5% حد ضرر بیشتر است، لیکویید شدن پیش از حد ضرر رخ نمی‌دهد.
- نرخ برد سربه‌سر **34.67%** و امید ریاضی **0.44R** است.
- اگر به‌جای اهرم خالی **20×** وارد شود، فاصلهٔ لیکویید شدن 4.5% می‌شود که پیش از حد ضرر 5% است و هشدار فعال می‌شود.
