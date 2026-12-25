# Coverage ledger

Standard: an area is **done** only when it has its own district built from a full OpenStreetMap pass -
its own world file, a place for every named shop or institution that sits within 20 m of a real street,
a stand a visitor can walk to for each place, the walkable check passing, and the district seen on screen
after deploy. Nothing in the city meets that bar yet except the districts listed below.

## Where the city stands

- Districts live, each built to the standard: **31**
- Places live across them: **7500**
- Localities in the ledger: **475** (OpenStreetMap place nodes inside the city box)
  - **21** of them have their own district
  - **229** have 20 or more registered places within 1 km without a district of their own - covered by a neighbour, not built in their own right
  - **156** have between 1 and 19 registered places within 1 km - partial
  - **90** have nothing registered within 1 km - empty

- Place source: OpenStreetMap named shops, amenities, offices, healthcare and tourism POIs (ODbL), kept only
  where the name sits within 20 m of a modelled street. Citywide that is 4,702 named places; 3,455 are already
  in a district, 1,247 are not.

## What this ledger cannot claim yet

- **The area list is not yet the corporation ward list.** GVMC has 120 wards in 10 zones after the Sep 2026
  delimitation (Bhimili 5, Madhurawada 7, East 18, South 16, North 20, West 17, Gajuwaka 19, Aganampudi 5,
  Anakapalle 6, Pendurthi 7). Ward names and boundaries are not sourced yet, so the backbone here is OpenStreetMap
  place nodes: a real dataset, not the statutory list.
- **Shop-level completeness is bounded by the source.** 4,702 named places is far short of every shop in a city
  this size. Nothing here can be described as "every shop on the street" until a source that actually lists them -
  a places API or street-level imagery - is in use. What the register does hold is the name as it reads on the
  board, for every place OpenStreetMap records.

## Districts live

| district | places |
|---|---|
| akkayyapalem | 913 |
| seethammadhara | 482 |
| dabagardens | 422 |
| mvpcolony | 362 |
| pendurthi | 356 |
| gajuwaka | 340 |
| hbcolony | 321 |
| maddilapalem | 313 |
| asilmetta | 312 |
| nad | 305 |
| dwarakanagar | 284 |
| lawsonsbay | 273 |
| jagadamba | 268 |
| marripalem | 262 |
| gopalapatnam | 247 |
| kancharapalem | 247 |
| waltair | 233 |
| siripuram | 213 |
| madhavadhara | 213 |
| madhurawada | 195 |
| simhachalam | 191 |
| rushikonda | 190 |
| poornamarket | 158 |
| pmpalem | 118 |
| anakapalle | 87 |
| kommadi | 58 |
| rkbeach | 38 |
| kurmannapalem | 32 |
| bheemunipatnam | 26 |
| araku | 25 |
| duvvada | 16 |

## Empty - 90 localities with nothing registered within 1 km

| locality | named POIs within 1 km | lat | lon |
|---|---|---|---|
| Govupeta | 10 | 17.8454 | 83.4070 |
| K Nagarapalem | 7 | 17.8407 | 83.4012 |
| Chinna Uppada | 6 | 17.8497 | 83.4106 |
| Hindhusthan Ship Yard Colony | 5 | 17.6856 | 83.2651 |
| Prakash Nagar | 5 | 17.6783 | 83.2475 |
| IT Hills Junction | 5 | 17.7950 | 83.3913 |
| Kotturu | 4 | 17.8540 | 83.4076 |
| Jai Andhra Colony | 4 | 17.6804 | 83.2619 |
| Sector J | 3 | 17.6832 | 83.2733 |
| Naval Park | 3 | 17.6897 | 83.2667 |
| Pedda Uppada | 3 | 17.8553 | 83.4114 |
| Gollala Timmapuram | 3 | 17.8119 | 83.4038 |
| MIG Colony | 3 | 17.6973 | 83.1947 |
| Sector L | 3 | 17.6800 | 83.2659 |
| Sector E | 3 | 17.6746 | 83.2821 |
| Naval Sailors Colony | 3 | 17.6820 | 83.2680 |
| Pedagantyada | 2 | 17.6657 | 83.2098 |
| Somannapalem | 2 | 17.8438 | 83.3977 |
| Gollapalem | 2 | 17.8419 | 83.3970 |
| Reddy Tungalam | 2 | 17.7020 | 83.1927 |
| Tungalam | 2 | 17.7051 | 83.1910 |
| Yarada | 2 | 17.6595 | 83.2760 |
| Wireless Station | 2 | 17.6723 | 83.2731 |
| Sector M | 2 | 17.6754 | 83.2769 |
| Madeena Bagh | 2 | 17.6220 | 83.1556 |
| Nadupura | 2 | 17.6232 | 83.1598 |
| New Dibbapaleam | 2 | 17.6680 | 83.2187 |
| Pedda Narava | 1 | 17.7453 | 83.1825 |
| Chepala Timmapuram | 1 | 17.8147 | 83.4083 |
| Gundi Gundam | 1 | 17.8431 | 83.2575 |
| Duvvapalem | 1 | 17.8187 | 83.2459 |
| Kapula Uppada | 1 | 17.8536 | 83.3856 |
| Reddilapalem | 1 | 17.8430 | 83.3958 |
| Kotha Narava | 1 | 17.7380 | 83.1880 |
| Vedurlanarava | 1 | 17.7226 | 83.1410 |
| Jaindra Colony | 1 | 17.6978 | 83.2612 |
| Venkannapalem | 1 | 17.6626 | 83.2160 |
| Auto Nagar | 0 | 17.6967 | 83.1892 |
| Pullam Botlapalem | 0 | 17.7025 | 83.1889 |
| Sathyavanipalem | 0 | 17.7292 | 83.1852 |
| Ahmed Nagar | 0 | 17.7344 | 83.1769 |
| Cheemalapalle (R) | 0 | 17.7585 | 83.1775 |
| Porlu Palem | 0 | 17.7745 | 83.1956 |
| Mandavari Palem | 0 | 17.7792 | 83.1670 |
| Veera Nagar | 0 | 17.8054 | 83.2242 |
| Dabbanda | 0 | 17.8198 | 83.2740 |
| Narayanagajapatirajupuram | 0 | 17.8516 | 83.2682 |
| Dibbamidipalem | 0 | 17.8526 | 83.2972 |
| Gangasani Agraharam | 0 | 17.8531 | 83.2704 |
| Saubhagyarayapuram | 0 | 17.8271 | 83.2501 |
| Appannapalem | 0 | 17.8373 | 83.2133 |
| Naravavanipalem | 0 | 17.8168 | 83.2212 |
| Dabbanda | 0 | 17.8157 | 83.2889 |
| Malapalli | 0 | 17.8226 | 83.2814 |
| Gollalapalem | 0 | 17.8169 | 83.2779 |
| Appikondapalem | 0 | 17.8234 | 83.2766 |
| Gandireddipalem | 0 | 17.8181 | 83.2744 |
| Sambhuvanipalem | 0 | 17.7988 | 83.3114 |
| Gangammapeta | 0 | 17.8319 | 83.1777 |
| Gorapalli | 0 | 17.8347 | 83.1774 |
| Kotnivanipalem | 0 | 17.8324 | 83.1713 |
| Gavarapalem | 0 | 17.8454 | 83.1803 |
| Mallunayudupalem | 0 | 17.8244 | 83.1511 |
| Mogalipuram | 0 | 17.8272 | 83.1581 |
| Gollapalem | 0 | 17.8460 | 83.1703 |
| Kotturu | 0 | 17.7145 | 83.1465 |
| Mangalipalem | 0 | 17.7064 | 83.1416 |
| Tavvavanipalem | 0 | 17.7928 | 83.1447 |
| Amrutapuram | 0 | 17.7845 | 83.1434 |
| Tammayyapalem | 0 | 17.7615 | 83.1435 |
| Amarupinivanipalem | 0 | 17.7653 | 83.1422 |
| Appayyapalem | 0 | 17.7572 | 83.1429 |
| Ippalavanipalem | 0 | 17.7697 | 83.1637 |
| Jerripotulapalem | 0 | 17.7683 | 83.1707 |
| Chintagatla | 0 | 17.7821 | 83.1624 |
| Pedagadi | 0 | 17.7971 | 83.1772 |
| Shrirampuram | 0 | 17.8060 | 83.1802 |
| Karakavanipalem | 0 | 17.8279 | 83.1831 |
| Gurammapalem | 0 | 17.8407 | 83.2155 |
| Govindapuram | 0 | 17.8508 | 83.2153 |
| Mudapaka | 0 | 17.8560 | 83.2181 |
| Cheemalapalle | 0 | 17.7821 | 83.1995 |
| Lakshmipuram | 0 | 17.7876 | 83.1982 |
| Chintala Agraharam | 0 | 17.7858 | 83.1915 |
| Vizinigiripalem | 0 | 17.7883 | 83.2439 |
| Hill Front O2 Valley | 0 | 17.8140 | 83.2943 |
| Bhagat Singh Nagar | 0 | 17.7380 | 83.2142 |
| Gangavaram | 0 | 17.6434 | 83.2276 |
| HPCL Steel Plant Area | 0 | 17.7022 | 83.2561 |
| RH Colony | 0 | 17.6703 | 83.1882 |

## Covered by a neighbouring district, no district of their own - 229 localities

| locality | registered within 1 km | named POIs within 1 km |
|---|---|---|
| Dwaraka Nagar | 661 | 728 |
| Bheem Nagar | 529 | 607 |
| Waltair Uplands | 492 | 586 |
| Ganesh Nagar | 542 | 583 |
| Ram Nagar | 463 | 558 |
| Balaji 99 Uplands | 436 | 522 |
| Srinivasa Nagar | 462 | 489 |
| Lalitha Nagar | 435 | 460 |
| Resavani Palem | 392 | 454 |
| Seetamma Peta | 406 | 450 |
| Dutt Island | 315 | 396 |
| Andhra University North Campus | 322 | 393 |
| Siripuram Junction | 304 | 385 |
| Siripuram | 299 | 377 |
| Santhipuram | 344 | 373 |
| Daspalla Hills | 262 | 354 |
| Jagadamba Junction | 285 | 353 |
| Gurudwara Junction | 306 | 336 |
| Isukathota | 270 | 336 |
| Santhi Nagaram SC Colony | 281 | 318 |
| Maddilapalem | 243 | 309 |
| Sector 4 | 264 | 305 |
| Sector 5 | 266 | 304 |
| TPT Colony | 266 | 298 |
| Sector 2 | 254 | 294 |
| Daba Gardens | 239 | 294 |
| Siripuram Junction | 219 | 286 |
| Sarada Nagar | 240 | 281 |
| Pendurti | 237 | 274 |
| MVP Colony | 238 | 270 |
| Sector 3 | 238 | 268 |
| Nandagiri Nagar | 255 | 268 |
| Sector 1 | 229 | 265 |
| Sector 8 | 229 | 261 |
| Bhanu Nagar | 220 | 256 |
| Ratnagiri Nagar | 219 | 255 |
| Pithapuram Colony | 198 | 255 |
| Railway New Colony | 237 | 254 |
| Balayya Sastri Layout | 227 | 252 |
| Collector Office Junction | 187 | 250 |
| Kanthi Nagar | 215 | 249 |
| Maharani Peta | 197 | 243 |
| N.A.D.VUDA Layout | 211 | 243 |
| Chinnamushidiwada | 208 | 242 |
| Ushodaya Junction | 214 | 241 |
| Akkayyapalem | 223 | 240 |
| Krishna Nagar | 168 | 231 |
| Sector 2 | 200 | 228 |
| KRM Colony | 186 | 225 |
| Allipuram | 180 | 221 |
| H B Colony | 185 | 220 |
| Papayarajupalem | 183 | 220 |
| SCBC Colony | 191 | 210 |
| Sector 7 | 187 | 209 |
| Sujatha Nagar | 171 | 207 |
| Seethammadara | 178 | 204 |
| Venkojipalem | 174 | 198 |
| Srinivasa Nagar | 186 | 195 |
| Sector 6 | 175 | 194 |
| Purna Market | 158 | 193 |

## Partial - 156 localities with 1 to 19 registered places within 1 km

| locality | registered within 1 km | named POIs within 1 km |
|---|---|---|
| Gajuwaka | 13 | 52 |
| Senathivani Palem | 14 | 42 |
| Sector 3 | 19 | 41 |
| Nehru Nagar | 19 | 41 |
| Sheela Nagar | 14 | 39 |
| Soldier Peta | 18 | 38 |
| CISF Quarters | 4 | 37 |
| Malkapuram | 4 | 37 |
| Jaggayyapalem | 14 | 36 |
| Sriram Nagar | 7 | 36 |
| Vinayaka Nagar | 12 | 36 |
| Operation Colony | 15 | 36 |
| Sri Haripuram | 7 | 35 |
| Old Post Office Area | 15 | 35 |
| Mustafa Colony | 15 | 34 |
| Simhagiri Colony | 10 | 34 |
| Vadapalem | 4 | 33 |
| Nathayyapalem | 11 | 31 |
| Simhapuri Colony | 6 | 31 |
| Mudasarlova | 15 | 31 |
| Shipyard Layout | 17 | 30 |
| Vammivanipalem | 5 | 29 |
| Rural Gopalapatnam | 11 | 29 |
| Burma Colony | 19 | 28 |
| Balaji Nagar | 15 | 28 |
| Ajanta Colony | 7 | 26 |
| Chinna Gadhili | 16 | 26 |
| Varahagiri Colony | 17 | 25 |
| Sector 2 | 7 | 25 |
| Vivekananda Colony | 12 | 25 |
| Kailasapuram | 19 | 24 |
| SIG Nagar | 19 | 24 |
| Azeemabad | 11 | 23 |
| Sector 5 | 7 | 23 |
| Sector 1 | 7 | 22 |
| Sector 4 | 6 | 22 |
| Ukkunagaram Township | 5 | 21 |
| Sector 3 | 8 | 21 |
| Saripalli | 13 | 20 |
| Sattivanipalem | 8 | 20 |
| Midhilapuri VUDA Colony | 16 | 20 |
| Taraka Rama Colony | 13 | 19 |
| Vambay Colony | 16 | 19 |
| Sector 6 | 5 | 19 |
| Sri Nagar | 9 | 18 |
| Apsara Colony | 12 | 18 |
| Nehrunagar | 8 | 17 |
| Etapalem | 15 | 17 |
| Nilakantapuram | 12 | 17 |
| Old Adavivaram | 15 | 17 |
| Rajiv Gruha Kalpa Housing Complex | 13 | 17 |
| Dayal Nagar Colony | 7 | 17 |
| Jagalavanipalem | 7 | 16 |
| Gnanapuram | 12 | 16 |
| Jodugullapalem | 7 | 16 |
| Prahaladapuram | 12 | 15 |
| Vijaya Durga Colony | 13 | 15 |
| Sandipini Nagar | 4 | 15 |
| Sector 7 | 2 | 15 |
| Visweswara Nagar | 8 | 14 |
| Ex Service Men Colony | 9 | 14 |
| Pedda Ghadhili | 11 | 14 |
| Endada | 3 | 14 |
| Duvvada | 13 | 14 |
| JNNURM Colony | 10 | 14 |
| Gollapeta | 10 | 13 |
| Rayavarapuvanipalem | 8 | 13 |
| Mubarak Colony | 1 | 13 |
| SC Colony | 2 | 13 |
| Sri Ramnagar | 7 | 13 |
| Startuo Village | 3 | 13 |
| Hill Number 2 | 3 | 13 |
| Rushikonda | 2 | 12 |
| Pittalayyavanipalem | 7 | 12 |
| Marikavalasa | 8 | 12 |
| Kotturu | 6 | 12 |
| Hindupuram | 5 | 12 |
| Srinivasa Nagar | 2 | 12 |
| Akkireddipalem | 7 | 11 |
| Musalayyapalem | 2 | 11 |

Data (c) OpenStreetMap contributors, ODbL. Ward counts from the GVMC delimitation as reported by Yo! Vizag, 2026.
