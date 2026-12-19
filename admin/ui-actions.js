// Bind only named actions. Product names, IDs and other data stay in DOM attributes.
(() => {
  const actions = {
    closeModal: () => closeModal(),
    deleteArea: control => deleteArea(control.dataset.id),
    deleteSlide: control => deleteSlide(control.dataset.id),
    editCategory: control => editCategory(control.dataset.id),
    editCoupon: control => editCoupon(control.dataset.id),
    editSiteSection: control => editSiteSection(control.dataset.id),
    goPageTarget: control => goPage(control.dataset.target),
    modalAddChip: control => modalAddChip(control.dataset.chip),
    modalAddImage: () => modalAddImage(),
    modalRemoveChip: control => modalRemoveChip(control.dataset.chip,Number(control.dataset.index)),
    modalRemoveImage: control => modalRemoveImage(Number(control.dataset.index)),
    openAreaModal: control => openAreaModal(control.dataset.id),
    openCustomerReviewModal: () => openCustomerReviewModal(null),
    openFeedbackModal: () => openFeedbackModal(null),
    openProductModal: control => openProductModal(control.dataset.id),
    openProductVideo: control => openProductVideo(control.dataset.id),
    openSlideModal: control => openSlideModal(control.dataset.id),
    openVariantInventory: control => openVariantInventory(control.dataset.id),
    removeCategory: control => removeCategory(control.dataset.id),
    removeCoupon: control => removeCoupon(control.dataset.id),
    resetAdminPassword: () => resetAdminPassword(),
    setProductArchivedAdd: control => setProductArchived(control.dataset.id,true),
    setProductArchivedOff: control => setProductArchived(control.dataset.id,false)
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
  }, true);
  document.addEventListener("change", event => {
    const select = event.target;
    if (select.matches("select[data-order-status]")) updateOrderStatus(select.dataset.orderStatus, select.value);
  });
})();
