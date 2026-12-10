import AppLogoIcon from './app-logo-icon';

export default function AppLogo() {
    return (
        <>
            <div className="bg-sidebar-accent border-sidebar-border flex aspect-square size-8 items-center justify-center rounded-md border">
                <AppLogoIcon className="size-6" />
            </div>
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="font-display mb-0.5 truncate leading-none font-semibold tracking-tight">ScaleGrid Encuestas</span>
                <span className="text-muted-foreground truncate text-[11px] leading-none">ScaleGrid Tech</span>
            </div>
        </>
    );
}
