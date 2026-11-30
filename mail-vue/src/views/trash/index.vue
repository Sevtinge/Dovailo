<template>
  <emailScroll
    ref="scroll"
    type="trash"
    :show-star="false"
    :show-account-icon="false"
    :getEmailList="getEmailList"
    :emailDelete="emailPermanentDelete"
    :emailRestore="emailRestore"
    actionLeft="6px"
    @jump="jumpContent"
  >
    <template #banner>
      <div class="trash-banner">
        <div class="trash-banner-text">
          <Icon class="trash-banner-icon" icon="hugeicons:delete-02" width="17" height="17"/>
          <span>{{ $t('trashNotice') }}</span>
        </div>
        <el-button
          v-perm="'email:delete'"
          size="small"
          type="danger"
          plain
          :loading="emptyLoading"
          :disabled="!trashTotal"
          @click="handleEmptyTrash"
        >
          {{ $t('emptyTrash') }}
        </el-button>
      </div>
    </template>
  </emailScroll>
</template>

<script setup>
import {computed, defineOptions, onMounted, ref} from "vue";
import {ElMessage, ElMessageBox} from "element-plus";
import {Icon} from "@iconify/vue";
import {useI18n} from "vue-i18n";
import emailScroll from "@/components/email-scroll/index.vue";
import {emailEmptyTrash, emailPermanentDelete, emailRestore, emailTrashList} from "@/request/email.js";
import {useEmailStore} from "@/store/email.js";
import router from "@/router/index.js";

defineOptions({
  name: 'trash'
})

const {t} = useI18n();
const scroll = ref({});
const emailStore = useEmailStore();
const emptyLoading = ref(false);

const trashTotal = computed(() => scroll.value?.total || scroll.value?.emailList?.length || 0);

function jumpContent(email) {
  emailStore.contentData.email = emailStore.toContentEmail(email)
  emailStore.contentData.delType = 'trash'
  emailStore.contentData.showStar = false
  emailStore.contentData.showReply = false
  emailStore.contentData.showUnread = false
  emailStore.contentData.showRestore = true
  router.push({name: 'content', params: {mailbox: 'trash'}})
}

function getEmailList(emailId, size) {
  return emailStore.fetchList(full => emailTrashList(emailId, size, full))
}

function handleEmptyTrash() {
  if (emptyLoading.value || !trashTotal.value) return;
  ElMessageBox.confirm(t('emptyTrashConfirm'), {
    confirmButtonText: t('confirm'),
    cancelButtonText: t('cancel'),
    type: 'warning'
  }).then(() => {
    emptyLoading.value = true;
    emailEmptyTrash().then(() => {
      ElMessage({
        message: t('emptyTrashSuccessMsg'),
        type: 'success',
        plain: true
      });
      scroll.value.refreshList?.();
    }).finally(() => {
      emptyLoading.value = false;
    });
  });
}

onMounted(() => {
  emailStore.trashScroll = scroll;
})
</script>

<style scoped lang="scss">
.trash-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 16px;
  background: var(--extra-light-fill);
  border-bottom: 1px solid var(--light-border-color);
  font-size: 13px;
  color: var(--secondary-text-color);
  flex-shrink: 0;

  @media (max-width: 767px) {
    padding: 8px 12px;
    font-size: 12.5px;
  }
}

.trash-banner-text {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.trash-banner-icon {
  flex-shrink: 0;
  color: var(--el-color-warning);
}
</style>
