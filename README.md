# www.kaushikborah.com

The website of Kaushik Borah, nuclear and particle phenomenologist at the University of Kentucky and Oak Ridge National Laboratory.

It is plain HTML, CSS and JavaScript, without a build step. GitHub Pages serves the `main` branch, and `CNAME` holds the address.

## Real data

The plots with real data on the home page are redrawn from two papers under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The credit is at the end of `index.html`.

- MicroBooNE: the 42 values in `cross_section.txt`, which comes with <https://arxiv.org/abs/1905.09694>. The cross sections are per nucleon, and the momentum and the angle of the muon are those that the detector reconstructs. The axes are swapped, and the plot ends at 1.7 GeV, while the last bins reach up to 2.5 GeV.
- Nab: figure 6 of <https://arxiv.org/abs/2508.16045>, on the right, read cell by cell and shown in other colors. Values below zero, which come from the subtracted background, are shown as zero, and the empty part above 0.0064 per microsecond squared is left out.

The other plots are calculated for this site. The points that the animations place on them are drawn at random from the calculation.

## Pictures and font

- `assets/photos/spallation-neutron-source.jpg`: Oak Ridge National Laboratory, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), cropped. Source: <https://commons.wikimedia.org/wiki/File:Spallation_Neutron_Source_(49940987888).jpg>
- `assets/photos/nab-experiment.jpg`: a still from the animation on the Nab page
- Figtree, the font: SIL Open Font License, see `assets/fonts/LICENSE.txt`
- The logos in `assets/logos/` belong to Fermilab, the University of Kentucky and Oak Ridge National Laboratory
