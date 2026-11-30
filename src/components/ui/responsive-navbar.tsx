import Navbar from "@/components/ui/navbar";
import TabletNavbar from "@/components/ui/tablet-navbar";
import LargeNavbar from "@/components/ui/large-navbar";

interface ResponsiveNavbarProps {
    className?: string;
}

export default function ResponsiveNavbar({ className = "" }: ResponsiveNavbarProps) {
    return (
        <header className={`sticky top-0 z-50 w-full ${className}`}>
            <div className="block md:hidden">
                <Navbar className="z-50" />
            </div>
            <div className="hidden md:block lg:hidden">
                <TabletNavbar />
            </div>
            <div className="hidden lg:block">
                <LargeNavbar />
            </div>
        </header>
    );
}
