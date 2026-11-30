import Navbar from "./navbar";

export default function TabletNavbar() {
    return (
        <Navbar
            viewport="tablet"
            className="hidden md:inline-flex lg:hidden z-50"
        />
    );
}
