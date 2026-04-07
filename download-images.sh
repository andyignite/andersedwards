#!/bin/bash
# Run this script BEFORE you take down your Webflow site
# to download the images locally into the images/ folder.

mkdir -p images

echo "Downloading Erased cover..."
curl -L -o images/erased-cover.jpg "https://cdn.prod.website-files.com/69ab189d5e10a43085bcceb2/69ab1a21cf875e43840c121e_ebook%20cover.jpg"

echo "Downloading What Happened to Ava cover..."
curl -L -o images/whta-cover.jpg "https://cdn.prod.website-files.com/69ab189d5e10a43085bcceb2/69ab1a3a35769ea76cacd90f_36b49556b1eec79e08bd7c79a5935200_WHTA.jpg"

echo "Downloading headshot..."
curl -L -o images/headshot.png "https://cdn.prod.website-files.com/69ab189d5e10a43085bcceb2/69ab284a6775fa221dace2c3_Headshot.png"

echo "Done! Images saved to images/ folder."
ls -la images/
