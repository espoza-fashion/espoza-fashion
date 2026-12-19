// Bind only named actions. Product names, IDs and other data stay in DOM attributes.
(() => {
  const actions = {
    addCurrentToCart: () => addCurrentToCart(),
    applyCartCoupon: () => applyCartCoupon(),
    buyCurrentProduct: () => buyCurrentProduct(),
    changeCartQty: control => changeCartQty(Number(control.dataset.index),-1),
    changeCartQtyAdd: control => changeCartQty(Number(control.dataset.index),1),
    changeQty: () => changeQty(-1),
    changeQtyAdd: () => changeQty(1),
    clearCartCoupon: () => clearCartCoupon(),
    closeDialog: control => $(control.dataset.dialog).close(),
    closeModalTarget: control => closeModal(control.dataset.target),
    closeModalTargetopenCartModal: control => { closeModal(control.dataset.target); openCartModal(); },
    closeModalTargetscrollToWishlist: control => { closeModal(control.dataset.target); scrollToWishlist(); },
    closeOrderReceipt: () => closeOrderReceipt(),
    closeProductImageViewer: () => closeProductImageViewer(),
    closeSeasonOpening: () => window.EspozaSeasons?.closeOpening(),
    customerLogout: () => customerLogout(),
    openCardProduct: control => openCardProduct(control),
    openCartModal: () => openCartModal(),
    openCustomerAccount: () => openCustomerAccount(),
    openCustomerMenu: control => openCustomerMenu(control),
    openOrderTracking: () => openOrderTracking(),
    openProductImageViewer: () => openProductImageViewer(),
    openSizeGuide: () => openSizeGuide(),
    openStockWaitlist: () => openStockWaitlist(),
    openSupportPage: () => openSupportPage(),
    openTrackingPage: () => openTrackingPage(),
    openWeightGuide: () => openWeightGuide(),
    playGalleryVideo: () => { setProductImage(currentProduct.images.length); playProductGalleryVideo(); },
    previewFabric: control => previewFabric(control),
    printOrderReceipt: () => printOrderReceipt(),
    proceedToCheckout: () => proceedToCheckout(),
    removeCartItem: control => removeCartItem(Number(control.dataset.index)),
    resendCustomerConfirmation: () => resendCustomerConfirmation(),
    resetCustomerPassword: () => resetCustomerPassword(),
    saveCustomerProfile: () => saveCustomerProfile(),
    scrollToPublicWishes: () => scrollToPublicWishes(),
    scrollToWishlist: () => scrollToWishlist(),
    selectColor: control => selectColor(control.value),
    selectSize: control => selectSize(control.dataset.size),
    sendReceiptWhatsApp: () => sendReceiptWhatsApp(),
    setCustomerAuthMode: () => setCustomerAuthMode(customerAuthMode==='signup'?'login':'signup'),
    setCustomerReviewRating: control => setCustomerReviewRating(Number(control.dataset.rating)),
    setProductImage: control => setProductImage(Number(control.dataset.index)),
    shareCurrentProduct: () => shareCurrentProduct(),
    shareFavorites: () => shareFavorites(),
    signInWithGoogle: () => signInWithGoogle(),
    submitCustomerAuth: () => submitCustomerAuth(),
    toggleCustomerReviews: () => toggleCustomerReviews(),
    toggleEspozaAssistant: () => toggleEspozaAssistant(),
    toggleEspozaAssistantOff: () => toggleEspozaAssistant(false),
    toggleWishlistByProduct: control => toggleWishlistByProduct(JSON.parse(control.dataset.wishId))
  };
  document.addEventListener("click", event => {
    const control = event.target.closest?.("[data-click]");
    if (!control || control.disabled) return;
    const name = control.dataset.click;
    if (Object.hasOwn(actions, name)) actions[name](control);
  });
  document.addEventListener("error", event => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    if (image.dataset.imageFallback === "placeholder" && image.src !== PLACEHOLDER) {
      image.src = PLACEHOLDER;
    }
    if (image.dataset.imageFallback === "original") restoreCatalogOriginal(image);
    if (image.dataset.imageNumber && image.parentElement) {
      image.hidden = true;
      image.parentElement.textContent = image.dataset.imageNumber;
    }
  }, true);
  document.addEventListener("load", event => {
    const action = event.target.dataset?.load;
    if (action === "stylesheet") event.target.media = "all";
    if (action === "setupGoogleOneTap") setupGoogleOneTap();
  }, true);
  document.addEventListener("scrollend", event => {
    if (event.target.dataset?.scrollend === "syncCardPhoto") syncCardPhoto(event.target);
  }, true);
  document.addEventListener("change", event => {
    if (event.target.dataset.change === "togglePriceNotifications") togglePriceNotifications(event.target);
  });
  document.addEventListener("submit", event => {
    if (event.target.dataset.submit === "submitCustomerReview") submitCustomerReview(event);
    if (event.target.dataset.submit === "submitElaraMessage") submitElaraMessage(event);
  });
})();
