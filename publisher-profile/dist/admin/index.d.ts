/**
 * Admin UI — Publisher Trust Profile
 *
 * One widget:
 * - publisher-trust-overview (half-size): score, 4 signal bars, recompute button
 *
 * One page:
 * - /publisher-profile: full profile view with metrics table, signals, snapshot history
 *
 * Note: This is a minimal React UI for EmDash admin. EmDash admin
 * components are injected via the adminEntry path in the plugin manifest.
 */
export declare function PublisherTrustOverviewWidget(): import("react/jsx-runtime").JSX.Element;
export declare function PublisherProfilePage(): import("react/jsx-runtime").JSX.Element;
declare const _default: {
    widgets: {
        "publisher-trust-overview": typeof PublisherTrustOverviewWidget;
    };
    pages: {
        "/publisher-profile": typeof PublisherProfilePage;
    };
};
export default _default;
//# sourceMappingURL=index.d.ts.map