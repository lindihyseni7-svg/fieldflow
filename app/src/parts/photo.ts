import boiler from "../../assets/photos/boiler.jpg";
import craft from "../../assets/photos/craft.jpg";
import drop from "../../assets/photos/drop.jpg";
import hands from "../../assets/photos/hands.jpg";
import technician from "../../assets/photos/technician.jpg";
import van from "../../assets/photos/van.jpg";

/** All photos are free to use, if their authors are named. */
export const photos = { boiler, craft, drop, hands, technician, van };
export const credits = [
  { photo: "technician", title: "Das Polieren des fertigen Rings", author: "trauringjuwelier", url: "https://www.flickr.com/photos/dertrauringjuwelier/5182170712" },
  { photo: "craft", title: "USS Theodore Roosevelt (CVN 71)", author: "U.S. Naval Forces Central Command", url: "https://www.flickr.com/photos/navcent/17642884896" },
  { photo: "drop", title: "Last few drops", author: "pshutterbug", url: "https://www.flickr.com/photos/pshan427/764271537" },
  { photo: "van", title: "1982 VW T25 “Doris”", author: "Kelvyn Skee", url: "https://www.flickr.com/photos/kelvynskee/9680000510" },
  { photo: "boiler", title: "Bunker R12 Den Helder", author: "Regionaal Archief Alkmaar", url: "https://www.flickr.com/photos/archiefalkmaar/21664912662" },
  { photo: "hands", title: "2012 Hardscape North America Trade Show", author: "Interlocking Concrete Pavement Institute", url: "https://www.flickr.com/photos/icpigallery/8169582170" },
] as const;
