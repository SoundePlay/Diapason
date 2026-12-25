# `mots.tsv.gz`

Liste de mots français avec leur prononciation et leur nombre de syllabes, tirée de [Lexique 3.83](http://www.lexique.org) (Boris New et Christophe Pallier), sous licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr). Ce fichier dérivé est distribué sous la même licence.

Changements : une seule prononciation par mot (la plus fréquente), trois colonnes (mot, phonétique, syllabes), mots triés par fréquence, expressions de plusieurs mots retirées.

Pour le refaire, depuis `Lexique383.tsv` :

```
node studio/data/mots.mjs Lexique383.tsv
```
