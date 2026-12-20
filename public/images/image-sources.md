# Sources visuelles client

Les visuels du catalogue existant proviennent des champs `image` servis avec les produits et catégories. Ils restent consommés tels quels côté frontend; `brik.jpg` est le seul asset local préexistant.

Les trois produits sans photo dans les données reçoivent un visuel de secours dédié, choisi pour correspondre à leur nom. La grande photo du hero montre une table de restaurant avec pizza, burger, salade et boissons. Ces pages Unsplash indiquent une utilisation gratuite sous la licence Unsplash :

- Soupe de légumes — [Bowl of vegetable soup](https://unsplash.com/photos/bowl-of-vegetable-soup-x4l4U-pHF9s)
- Couscous à l'agneau — [A white plate topped with rice and vegetables](https://unsplash.com/photos/a-white-plate-topped-with-rice-and-vegetables-lOMCKZ1LHQ4)
- Eau minérale 50 cl — [A close up of a water bottle on a table](https://unsplash.com/photos/a-close-up-of-a-water-bottle-on-a-table-svMGVSupipQ)
- Hero — [A table topped with lots of food and drinks](https://unsplash.com/photos/a-table-topped-with-lots-of-food-and-drinks-77eaFI4BV5o)

Les images utilisent les variantes Unsplash `auto=format`, avec une largeur et une qualité adaptées à leur emplacement. Le navigateur les charge en différé pour les cartes; le hero est prioritaire.
